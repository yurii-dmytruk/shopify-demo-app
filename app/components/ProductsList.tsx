import {
  Page,
  Layout,
  Card,
  ResourceList,
  ResourceItem,
  Text,
  Button,
  ButtonGroup,
  Badge,
  EmptyState,
  Banner,
} from "@shopify/polaris";

interface Product {
  id: string;
  title: string;
  handle: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  totalInventory: number;
  price?: string;
  compareAtPrice?: string;
}

interface ProductsListProps {
  products: Product[];
  error: string | null;
  onAdd: () => void;
  onEdit: (productId: string) => void;
  onDelete: (productId: string) => void;
  isDeleting: boolean;
}

export function ProductsList({
  products,
  error,
  onAdd,
  onEdit,
  onDelete,
  isDeleting,
}: ProductsListProps) {
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return <Badge tone="success">Active</Badge>;
      case "DRAFT":
        return <Badge tone="info">Draft</Badge>;
      case "ARCHIVED":
        return <Badge tone="critical">Archived</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const formatPrice = (price: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(parseFloat(price));
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <Page
      title="Products"
      primaryAction={{
        content: "Add product",
        onAction: onAdd,
      }}
    >
      <Layout>
        <Layout.Section>
          {error && (
            <Banner tone="critical">
              <p>{error}</p>
            </Banner>
          )}
          
          <Card>
            {products.length === 0 ? (
              <EmptyState
                heading="No products found"
                action={{
                  content: "Add product",
                  onAction: onAdd,
                }}
                image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              >
                <p>Start by adding your first product to your store.</p>
              </EmptyState>
            ) : (
              <ResourceList
                resourceName={{ singular: "product", plural: "products" }}
                items={products}
                renderItem={(item) => {
                  const { id, title, status, createdAt, totalInventory, price } = item;
                  const media = (
                    <div style={{ width: 40, height: 40, backgroundColor: "#f6f6f7", borderRadius: 4 }} />
                  );

                  return (
                    <ResourceItem
                      id={id}
                      media={media}
                      accessibilityLabel={`View details for ${title}`}
                      onClick={() => {}}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                        <div>
                          <Text variant="bodyMd" fontWeight="bold" as="h3">
                            {title}
                          </Text>
                          <div style={{ marginTop: 4 }}>
                            {getStatusBadge(status)}
                          </div>
                          <div style={{ marginTop: 4, fontSize: "14px", color: "#6d7175" }}>
                            Created: {formatDate(createdAt)} • Inventory: {totalInventory || 0}
                            {price && ` • Price: ${formatPrice(price)}`}
                          </div>
                        </div>
                        <ButtonGroup>
                          <Button 
                            size="slim" 
                            onClick={() => onEdit(id.split("/").pop() || "")}
                          >
                            Edit
                          </Button>
                          <Button
                            size="slim"
                            tone="critical"
                            onClick={() => onDelete(id)}
                            loading={isDeleting}
                          >
                            Delete
                          </Button>
                        </ButtonGroup>
                      </div>
                    </ResourceItem>
                  );
                }}
              />
            )}
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
