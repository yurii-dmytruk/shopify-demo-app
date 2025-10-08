import { useState, useEffect } from "react";
import { useActionData, useNavigation, Form, useFetcher } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  FormLayout,
  TextField,
  Select,
  Button,
  Banner,
} from "@shopify/polaris";

interface Product {
  id: string;
  title: string;
  description: string;
  productType: string;
  vendor: string;
  tags: string[];
  status: string;
  variants?: {
    edges: Array<{
      node: {
        id: string;
        price: string;
        compareAtPrice?: string;
      };
    }>;
  };
}

interface EditProductProps {
  product: Product;
  onCancel: () => void;
}

interface FormData {
  title: string;
  description: string;
  productType: string;
  vendor: string;
  tags: string;
  status: string;
  price: string;
  compareAtPrice: string;
  variantId: string;
}

export function EditProduct({ product, onCancel }: EditProductProps) {
  const actionData = useActionData<any>();
  const navigation = useNavigation();
  const fetcher = useFetcher();
  const isSubmitting = navigation.state === "submitting" || fetcher.state === "submitting";

  const [formData, setFormData] = useState<FormData>({
    title: "",
    description: "",
    productType: "",
    vendor: "",
    tags: "",
    status: "DRAFT",
    price: "",
    compareAtPrice: "",
    variantId: "",
  });

  const statusOptions = [
    { label: "Draft", value: "DRAFT" },
    { label: "Active", value: "ACTIVE" },
    { label: "Archived", value: "ARCHIVED" },
  ];

  useEffect(() => {
    if (product) {
      const variant = product.variants?.edges?.[0]?.node;
      setFormData({
        title: product.title || "",
        description: product.description || "",
        productType: product.productType || "",
        vendor: product.vendor || "",
        tags: product.tags?.join(", ") || "",
        status: product.status || "DRAFT",
        price: variant?.price || "",
        compareAtPrice: variant?.compareAtPrice || "",
        variantId: variant?.id || "",
      });
    }
  }, [product]);

  // Monitor fetcher state for successful submission
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data && (fetcher.data as any)?.success) {
      // Successfully submitted, go back to list
      onCancel();
    }
  }, [fetcher.state, fetcher.data, onCancel]);

  const handleFieldChange = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const productId = product.id.split("/").pop();
    fetcher.submit(
      {
        action: "update",
        productId: productId || "",
        title: formData.title,
        description: formData.description,
        productType: formData.productType,
        vendor: formData.vendor,
        tags: formData.tags,
        status: formData.status,
        price: formData.price,
        compareAtPrice: formData.compareAtPrice,
        variantId: formData.variantId,
      },
      { method: "post" }
    );
  };

  return (
    <Page title="Edit Product">
      <Layout>
        <Layout.Section>
          {(actionData as any)?.error && (
            <Banner tone="critical">
              <p>{(actionData as any).error}</p>
            </Banner>
          )}
          
          <Card>
            <form onSubmit={handleSubmit}>
              <FormLayout>
                <TextField
                  label="Product Title"
                  value={formData.title}
                  onChange={(value) => handleFieldChange("title", value)}
                  name="title"
                  autoComplete="off"
                  helpText="The name of your product"
                />

                <TextField
                  label="Description"
                  value={formData.description}
                  onChange={(value) => handleFieldChange("description", value)}
                  name="description"
                  multiline={4}
                  autoComplete="off"
                  helpText="Describe your product"
                />

                <FormLayout.Group>
                  <TextField
                    label="Product Type"
                    value={formData.productType}
                    onChange={(value) => handleFieldChange("productType", value)}
                    name="productType"
                    autoComplete="off"
                    helpText="e.g., Clothing, Electronics"
                  />

                  <TextField
                    label="Vendor"
                    value={formData.vendor}
                    onChange={(value) => handleFieldChange("vendor", value)}
                    name="vendor"
                    autoComplete="off"
                    helpText="Brand or manufacturer"
                  />
                </FormLayout.Group>

                <TextField
                  label="Tags"
                  value={formData.tags}
                  onChange={(value) => handleFieldChange("tags", value)}
                  name="tags"
                  autoComplete="off"
                  helpText="Separate tags with commas"
                />

                <FormLayout.Group>
                  <Select
                    label="Status"
                    options={statusOptions}
                    value={formData.status}
                    onChange={(value) => handleFieldChange("status", value)}
                    name="status"
                  />

                  <TextField
                    label="Price"
                    type="number"
                    step={0.01}
                    value={formData.price}
                    onChange={(value) => handleFieldChange("price", value)}
                    name="price"
                    prefix="$"
                    autoComplete="off"
                  />
                </FormLayout.Group>

                <TextField
                  label="Compare at Price"
                  type="number"
                  step={0.01}
                  value={formData.compareAtPrice}
                  onChange={(value) => handleFieldChange("compareAtPrice", value)}
                  name="compareAtPrice"
                  prefix="$"
                  autoComplete="off"
                  helpText="Original price before discount"
                />

                <div style={{ display: "flex", gap: "12px", marginTop: "20px" }}>
                  <Button submit variant="primary" loading={isSubmitting}>
                    Update Product
                  </Button>
                  <Button onClick={onCancel}>
                    Cancel
                  </Button>
                </div>
              </FormLayout>
            </form>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
