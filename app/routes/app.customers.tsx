import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  ResourceList,
  ResourceItem,
  Text,
  Badge,
  EmptyState,
  Banner,
  Button,
  TextField,
  Filters,
  ChoiceList,
} from "@shopify/polaris";
import { useState, useCallback } from "react";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  try {
    const response = await admin.graphql(`
      query getCustomers($first: Int!) {
        customers(first: $first) {
          edges {
            node {
              id
              firstName
              lastName
              email
              phone
              createdAt
              updatedAt
              state
              totalSpent
              ordersCount
              defaultAddress {
                address1
                city
                province
                country
                zip
              }
            }
          }
        }
      }
    `, {
      variables: { first: 50 }
    });

    const data = await response.json();
    return json({ customers: data.data?.customers?.edges || [] });
  } catch (error) {
    console.error("Error fetching customers:", error);
    return json({ customers: [], error: "Failed to fetch customers" });
  }
};

export default function Customers() {
  const { customers, error } = useLoaderData<typeof loader>();
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState<string[]>([]);

  const statusOptions = [
    { label: "Enabled", value: "enabled" },
    { label: "Disabled", value: "disabled" },
    { label: "Invited", value: "invited" },
    { label: "Declined", value: "declined" },
  ];

  const handleFiltersChange = useCallback((appliedFilters: any) => {
    setStatusFilter(appliedFilters.status || []);
  }, []);

  const handleFiltersClear = useCallback(() => {
    setStatusFilter([]);
  }, []);

  const getStatusBadge = (state: string) => {
    switch (state) {
      case "enabled":
        return <Badge tone="success">Enabled</Badge>;
      case "disabled":
        return <Badge tone="critical">Disabled</Badge>;
      case "invited":
        return <Badge tone="info">Invited</Badge>;
      case "declined":
        return <Badge tone="warning">Declined</Badge>;
      default:
        return <Badge>{state}</Badge>;
    }
  };

  const formatCurrency = (amount: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(parseFloat(amount));
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const filteredCustomers = customers.filter((edge: any) => {
    const customer = edge.node;
    const fullName = `${customer.firstName || ""} ${customer.lastName || ""}`.toLowerCase();
    const email = customer.email?.toLowerCase() || "";
    const searchLower = searchValue.toLowerCase();
    
    const matchesSearch = !searchValue || 
      fullName.includes(searchLower) || 
      email.includes(searchLower);
    
    const matchesStatus = statusFilter.length === 0 || 
      statusFilter.includes(customer.state);
    
    return matchesSearch && matchesStatus;
  });

  const filters = [
    {
      key: "status",
      label: "Status",
      filter: (
        <ChoiceList
          title="Customer status"
          titleHidden
          choices={statusOptions}
          selected={statusFilter}
          onChange={setStatusFilter}
          allowMultiple
        />
      ),
      shortcut: true,
    },
  ];

  const appliedFilters = statusFilter.length > 0 ? [{ key: "status", label: `Status: ${statusFilter.join(", ")}`, onRemove: () => setStatusFilter([]) }] : [];

  if (error) {
    return (
      <Page title="Customers">
        <Layout>
          <Layout.Section>
            <Banner tone="critical">
              <p>{error}</p>
            </Banner>
          </Layout.Section>
        </Layout>
      </Page>
    );
  }

  return (
    <Page title="Customers">
      <Layout>
        <Layout.Section>
          <Card>
            {customers.length === 0 ? (
              <EmptyState
                heading="No customers found"
                image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
              >
                <p>No customers have been found in your store yet.</p>
              </EmptyState>
            ) : (
              <>
                <div style={{ padding: "16px 0" }}>
                  <TextField
                    label="Search customers"
                    value={searchValue}
                    onChange={setSearchValue}
                    placeholder="Search by name or email"
                    clearButton
                    onClearButtonClick={() => setSearchValue("")}
                  />
                </div>
                
                <Filters
                  queryValue=""
                  filters={filters}
                  appliedFilters={appliedFilters}
                  onFiltersChange={handleFiltersChange}
                  onFiltersClear={handleFiltersClear}
                />

                <ResourceList
                  resourceName={{ singular: "customer", plural: "customers" }}
                  items={filteredCustomers.map((edge: any) => ({
                    id: edge.node.id,
                    firstName: edge.node.firstName,
                    lastName: edge.node.lastName,
                    email: edge.node.email,
                    phone: edge.node.phone,
                    createdAt: edge.node.createdAt,
                    state: edge.node.state,
                    totalSpent: edge.node.totalSpent,
                    ordersCount: edge.node.ordersCount,
                    defaultAddress: edge.node.defaultAddress,
                  }))}
                  renderItem={(item) => {
                    const { id, firstName, lastName, email, phone, createdAt, state, totalSpent, ordersCount, defaultAddress } = item;
                    const fullName = `${firstName || ""} ${lastName || ""}`.trim() || "No name";
                    const media = (
                      <div style={{ 
                        width: 40, 
                        height: 40, 
                        backgroundColor: "#f6f6f7", 
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "16px",
                        fontWeight: "bold",
                        color: "#6d7175"
                      }}>
                        {fullName.charAt(0).toUpperCase()}
                      </div>
                    );

                    return (
                      <ResourceItem
                        id={id}
                        media={media}
                        accessibilityLabel={`View details for ${fullName}`}
                        onClick={() => {}}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                          <div>
                            <Text variant="bodyMd" fontWeight="bold" as="h3">
                              {fullName}
                            </Text>
                            <div style={{ marginTop: 4 }}>
                              <Text variant="bodySm" color="subdued">
                                {email}
                              </Text>
                            </div>
                            {phone && (
                              <div style={{ marginTop: 2 }}>
                                <Text variant="bodySm" color="subdued">
                                  {phone}
                                </Text>
                              </div>
                            )}
                            {defaultAddress && (
                              <div style={{ marginTop: 2 }}>
                                <Text variant="bodySm" color="subdued">
                                  {defaultAddress.city}, {defaultAddress.province} {defaultAddress.country}
                                </Text>
                              </div>
                            )}
                            <div style={{ marginTop: 8, display: "flex", gap: "8px", alignItems: "center" }}>
                              {getStatusBadge(state)}
                              <Text variant="bodySm" color="subdued">
                                Joined: {formatDate(createdAt)}
                              </Text>
                            </div>
                            <div style={{ marginTop: 4, fontSize: "14px", color: "#6d7175" }}>
                              {ordersCount} orders • {formatCurrency(totalSpent)} spent
                            </div>
                          </div>
                        </div>
                      </ResourceItem>
                    );
                  }}
                />
              </>
            )}
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
