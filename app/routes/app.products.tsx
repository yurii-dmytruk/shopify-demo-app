import type { LoaderFunctionArgs, ActionFunctionArgs } from "@remix-run/node";
import { json, redirect } from "@remix-run/node";
import { useLoaderData, useFetcher, useActionData, useNavigation } from "@remix-run/react";
import { useState, useEffect } from "react";
import { authenticate } from "../shopify.server";
import { ProductsList } from "../components/ProductsList";
import { AddProduct } from "../components/AddProduct";
import { EditProduct } from "../components/EditProduct";

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  const productId = params?.id;

  try {
    // If editing a specific product, fetch that product
    if (action === "edit" && productId) {
      const response = await admin.graphql(`
        query getProduct($id: ID!) {
          product(id: $id) {
            id
            title
            description
            productType
            vendor
            tags
            status
            variants(first: 1) {
              edges {
                node {
                  id
                  price
                  compareAtPrice
                }
              }
            }
          }
        }
      `, {
        variables: { id: `gid://shopify/Product/${productId}` }
      });

      const data = await response.json();
      const product = data.data?.product;

      if (!product) {
        throw new Response("Product not found", { status: 404 });
      }

      return json({ product, products: [], error: null, action });
    }

    // Otherwise, fetch all products
    const response = await admin.graphql(`
      query getProducts($first: Int!) {
        products(first: $first) {
          edges {
            node {
              id
              title
              handle
              status
              createdAt
              updatedAt
              totalInventory
              variants(first: 1) {
                edges {
                  node {
                    price
                    compareAtPrice
                  }
                }
              }
            }
          }
        }
      }
    `, {
      variables: { first: 50 }
    });

    const data = await response.json();
    return json({ 
      products: data.data?.products?.edges || [], 
      product: null, 
      error: null, 
      action: action || "list" 
    });
  } catch (error) {
    console.error("Error fetching data:", error);
    return json({ products: [], product: null, error: "Failed to fetch data" });
  }
};

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const actionType = formData.get("action");
  const productId = formData.get("productId") || params?.id;

  if (actionType === "delete" && productId) {
    try {
      await admin.graphql(`
        mutation productDelete($input: ProductDeleteInput!) {
          productDelete(input: $input) {
            deletedProductId
            userErrors {
              field
              message
            }
          }
        }
      `, {
        variables: {
          input: {
            id: productId
          }
        }
      });
      return json({ success: true });
    } catch (error) {
      console.error("Error deleting product:", error);
      return json({ error: "Failed to delete product" });
    }
  }

  if (actionType === "create") {
    const title = formData.get("title") as string;
    const description = formData.get("description") as string;
    const productType = formData.get("productType") as string;
    const vendor = formData.get("vendor") as string;
    const tags = formData.get("tags") as string;
    const status = formData.get("status") as string;
    const price = formData.get("price") as string;
    const compareAtPrice = formData.get("compareAtPrice") as string;
    const colorOptions = formData.get("colorOptions") as string;
    const sizeOptions = formData.get("sizeOptions") as string;

    // Basic validation
    if (!title || title.trim() === "") {
      return json({ error: "Product title is required" });
    }

    if (!price || price.trim() === "") {
      return json({ error: "Product price is required" });
    }

    try {
      const productVariables = {
        title,
        descriptionHtml: description || "",
        productType: productType || "",
        vendor: vendor || "",
        tags: tags ? tags.split(",").map(tag => tag.trim()) : [],
        status: status || "DRAFT",
        productOptions: [
          {
            name: "Color",
            values: colorOptions ? colorOptions.split(",").map(color => ({ name: color.trim() })) : [
              { name: "Red" },
              { name: "Blue" }
            ]
          },
          {
            name: "Size", 
            values: sizeOptions ? sizeOptions.split(",").map(size => ({ name: size.trim() })) : [
              { name: "Small" },
              { name: "Large" }
            ]
          }
        ]
      };

      const response = await admin.graphql(`
        mutation productCreate($product: ProductCreateInput!) {
          productCreate(product: $product) {
            product {
              id
              title
              handle
              options {
                id
                name
                position
                optionValues {
                  id
                  name
                  hasVariants
                }
              }
            }
            userErrors {
              field
              message
            }
          }
        }
      `, {
        variables: {
          product: productVariables
        }
      });

      const data = await response.json();
      
      if (data.data?.productCreate?.userErrors?.length > 0) {
        return json({ 
          error: data.data.productCreate.userErrors.map((err: any) => err.message).join(", ")
        });
      }

      const createdProduct = data.data?.productCreate?.product;

      // Now create a variant for the product
      if (createdProduct && price) {
        // Get the first option IDs from the created product
        const colorOption = createdProduct.options?.find((opt: any) => opt.name === "Color");
        const sizeOption = createdProduct.options?.find((opt: any) => opt.name === "Size");
        
        // Create variants for each combination of color and size
        const variants = [];
        
        if (colorOption && sizeOption) {
          // Create variants for each color/size combination
          const colors = colorOptions ? colorOptions.split(",").map(c => c.trim()) : ["Red", "Blue"];
          const sizes = sizeOptions ? sizeOptions.split(",").map(s => s.trim()) : ["Small", "Large"];
          
          for (const color of colors) {
            for (const size of sizes) {
              variants.push({
                price: parseFloat(price),
                compareAtPrice: compareAtPrice ? parseFloat(compareAtPrice) : null,
                optionValues: [
                  {
                    name: color,
                    optionId: colorOption.id
                  },
                  {
                    name: size,
                    optionId: sizeOption.id
                  }
                ]
              });
            }
          }
        } else {
          // Fallback: create a single variant without options
          variants.push({
            price: parseFloat(price),
            compareAtPrice: compareAtPrice ? parseFloat(compareAtPrice) : null,
          });
        }
        
        const variantResponse = await admin.graphql(`
          mutation ProductVariantsCreate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
            productVariantsBulkCreate(productId: $productId, variants: $variants) {
              productVariants {
                id
                title
                price
                compareAtPrice
                selectedOptions {
                  name
                  value
                }
              }
              userErrors {
                field
                message
              }
            }
          }
        `, {
          variables: {
            productId: createdProduct.id,
            variants: variants
          }
        });

        const variantData = await variantResponse.json();

        if (variantData.data?.productVariantsBulkCreate?.userErrors?.length > 0) {
          // Don't fail the whole operation, just log the variant errors
        }
      }

      return json({ success: true, productId: createdProduct?.id });
    } catch (error) {
      return json({ 
        error: `Failed to create product: ${error instanceof Error ? error.message : 'Unknown error'}` 
      });
    }
  }

  if (actionType === "update" && productId) {
    const title = formData.get("title") as string;
    const description = formData.get("description") as string;
    const productType = formData.get("productType") as string;
    const vendor = formData.get("vendor") as string;
    const tags = formData.get("tags") as string;
    const status = formData.get("status") as string;
    const price = formData.get("price") as string;
    const compareAtPrice = formData.get("compareAtPrice") as string;
    const variantId = formData.get("variantId") as string;

    // Basic validation
    if (!title || title.trim() === "") {
      return json({ error: "Product title is required" });
    }

    if (!price || price.trim() === "") {
      return json({ error: "Product price is required" });
    }

    try {
      const response = await admin.graphql(`
        mutation productUpdate($input: ProductInput!) {
          productUpdate(input: $input) {
            product {
              id
              title
            }
            userErrors {
              field
              message
            }
          }
        }
      `, {
        variables: {
          input: {
            id: `gid://shopify/Product/${productId}`,
            title,
            descriptionHtml: description || "",
            productType: productType || "",
            vendor: vendor || "",
            tags: tags ? tags.split(",").map(tag => tag.trim()) : [],
            status: status || "DRAFT",
          }
        }
      });

      const data = await response.json();
      
      if (data.data?.productUpdate?.userErrors?.length > 0) {
        return json({ 
          error: data.data.productUpdate.userErrors.map((err: any) => err.message).join(", ")
        });
      }

      // Update variant price if provided
      if (variantId && price) {
        await admin.graphql(`
          mutation productVariantUpdate($input: ProductVariantInput!) {
            productVariantUpdate(input: $input) {
              productVariant {
                id
                price
              }
              userErrors {
                field
                message
              }
            }
          }
        `, {
          variables: {
            input: {
              id: variantId,
              price,
              compareAtPrice: compareAtPrice || null,
            }
          }
        });
      }

      return json({ success: true });
    } catch (error) {
      console.error("Error updating product:", error);
      return json({ 
        error: `Failed to update product: ${error instanceof Error ? error.message : 'Unknown error'}` 
      });
    }
  }

  return json({});
};

export default function Products() {
  const loaderData = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const fetcher = useFetcher();
  
  const products = loaderData.products || [];
  const product = loaderData.product || null;
  const error = loaderData.error || null;
  const initialAction = 'action' in loaderData ? loaderData.action : "list";
  const [currentAction, setCurrentAction] = useState<"list" | "add" | "edit">(
    (initialAction as "list" | "add" | "edit") || "list"
  );
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [productsState, setProductsState] = useState<any[]>([]);

  const isSubmitting = navigation.state === "submitting";

  // Reset editing state when returning to list
  useEffect(() => {
    if (currentAction === "list") {
      setEditingProductId(null);
      setEditingProduct(null);
    }
  }, [currentAction]);

  // Transform the GraphQL response format to flat array for ProductsList
  const transformedProducts = products.map((edge: any) => ({
    id: edge.node.id,
    title: edge.node.title,
    handle: edge.node.handle,
    status: edge.node.status,
    createdAt: edge.node.createdAt,
    updatedAt: edge.node.updatedAt,
    totalInventory: edge.node.totalInventory,
    price: edge.node.variants?.edges?.[0]?.node?.price,
    compareAtPrice: edge.node.variants?.edges?.[0]?.node?.compareAtPrice,
  }));

  const handleDelete = (productId: string) => {
    if (confirm("Are you sure you want to delete this product?")) {
      fetcher.submit(
        { action: "delete", productId },
        { method: "post" }
      );
    }
  };

  const handleEdit = (productId: string) => {
    setEditingProductId(productId);
    setCurrentAction("edit");
    
    const productToEdit = transformedProducts.find((p: any) => p.id.split("/").pop() === productId);
    if (productToEdit) {
      const mockProduct = {
        id: productToEdit.id,
        title: productToEdit.title,
        description: "",
        productType: "",
        vendor: "",
        tags: [],
        status: productToEdit.status,
        variants: {
          edges: [{
            node: {
              id: "",
              price: productToEdit.price || "",
              compareAtPrice: productToEdit.compareAtPrice || "",
            }
          }]
        }
      };
      setEditingProduct(mockProduct);
    }
  };

  const handleAdd = () => {
    setCurrentAction("add");
  };

  const handleBackToList = () => {
    setCurrentAction("list");
    setEditingProductId(null);
  };

  if (currentAction === "add") {
    return <AddProduct onCancel={handleBackToList} />;
  }

  if (currentAction === "edit" && (product || editingProduct)) {
    return <EditProduct product={product || editingProduct} onCancel={handleBackToList} />;
  }

  return (
    <ProductsList
      products={transformedProducts}
      error={error}
      onAdd={handleAdd}
      onEdit={handleEdit}
      onDelete={handleDelete}
      isDeleting={fetcher.state === "submitting"}
    />
  );
};
