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
  console.log("🚀 Starting customer fetch process...");
  const { admin } = await authenticate.admin(request);
  console.log("✅ Admin authentication successful");

  try {
    console.log("📡 Sending GraphQL request to fetch customers...");
    const response = await admin.graphql(
      `#graphql
      query CustomerList {
        customers(first: 50) {
          nodes {
            id
            firstName
            lastName
            email
            phone
            createdAt
            updatedAt
            numberOfOrders
            state
            amountSpent {
              amount
              currencyCode
            }
            verifiedEmail
            taxExempt
            tags
            addresses {
              id
              firstName
              lastName
              address1
              city
              province
              country
              zip
              phone
              name
              provinceCode
              countryCodeV2
            }
            defaultAddress {
              id
              address1
              city
              province
              country
              zip
              phone
              provinceCode
              countryCodeV2
            }
          }
        }
      }`
    );

    console.log("📊 Processing GraphQL response...");
    const data = await response.json();
    console.log("🔍 Raw GraphQL response:", JSON.stringify(data, null, 2));
    
    const customers = data.data?.customers?.nodes || [];
    
    console.log(`👥 Found ${customers.length} customers`);
    console.log("🔍 Response structure check:");
    console.log("  - data exists:", !!data.data);
    console.log("  - customers exists:", !!data.data?.customers);
    console.log("  - nodes exists:", !!data.data?.customers?.nodes);
    console.log("  - nodes is array:", Array.isArray(data.data?.customers?.nodes));
    
    if (customers.length > 0) {
      console.log("📋 Customer details:");
      customers.forEach((customer: any, index: number) => {
        console.log(`  ${index + 1}. 👤 ${customer.firstName || 'No first name'} ${customer.lastName || 'No last name'}`);
        console.log(`     📧 Email: ${customer.email || 'No email'}`);
        console.log(`     📱 Phone: ${customer.phone || 'No phone'}`);
        console.log(`     🏷️  State: ${customer.state || 'No state'}`);
        console.log(`     🛒 Orders: ${customer.numberOfOrders || 0}`);
        console.log(`     💰 Spent: ${customer.amountSpent?.amount || '0'} ${customer.amountSpent?.currencyCode || 'USD'}`);
        console.log(`     📅 Created: ${customer.createdAt || 'No date'}`);
        console.log("     ---");
      });
    } else {
      console.log("😔 No customers found in the store");
    }
    
    console.log("✅ Customer fetch completed successfully");
    return json({ customers, error: undefined });
  } catch (error) {
    console.error("❌ Error fetching customers:", error);
    console.error("🔍 Error details:", {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      name: error instanceof Error ? error.name : 'Unknown',
      cause: error instanceof Error ? error.cause : undefined
    });
    
    // Log the full error object for more details
    console.error("📋 Full error object:", error);
    
    return json({ customers: [], error: "Failed to fetch customers" });
  }
};

export default function Customers() {
  const { customers, error } = useLoaderData<typeof loader>() as { customers: any[]; error?: string };
  const [searchValue, setSearchValue] = useState("");
  const [statusFilter, setStatusFilter] = useState<string[]>([]);

  console.log("🎨 Customers component rendered");
  console.log(`📊 Received ${customers.length} customers from loader`);
  if (error) {
    console.log("⚠️ Error state:", error);
  }

  const statusOptions = [
    { label: "Enabled", value: "enabled" },
    { label: "Disabled", value: "disabled" },
    { label: "Invited", value: "invited" },
  ];

  const handleFiltersChange = useCallback((appliedFilters: any) => {
    setStatusFilter(appliedFilters.status || []);
  }, []);

  const handleFiltersClear = useCallback(() => {
    setStatusFilter([]);
  }, []);

  const getStatusBadge = (state: string) => {
    switch (state?.toLowerCase()) {
      case "enabled":
        return <Badge tone="success">Enabled</Badge>;
      case "disabled":
        return <Badge tone="critical">Disabled</Badge>;
      case "invited":
        return <Badge tone="info">Invited</Badge>;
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

  const filteredCustomers = customers.filter((customer: any) => {
    const fullName = `${customer.firstName || ""} ${customer.lastName || ""}`.toLowerCase();
    const email = customer.email?.toLowerCase() || "";
    const searchLower = searchValue.toLowerCase();
    
    const matchesSearch = !searchValue || 
      fullName.includes(searchLower) || 
      email.includes(searchLower);
    
    const matchesStatus = statusFilter.length === 0 || 
      statusFilter.includes(customer.state?.toLowerCase());
    
    return matchesSearch && matchesStatus;
  });

  console.log(`🔍 Filtering results: ${filteredCustomers.length} customers match current filters`);
  console.log(`🔎 Search term: "${searchValue}"`);
  console.log(`🏷️ Status filters: [${statusFilter.join(", ")}]`);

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
              {error.includes('special approval') && (
                <div style={{ marginTop: '16px' }}>
                  <p><strong>🔒 Protected Customer Data</strong></p>
                  <p>Shopify has implemented new security restrictions for customer data access. To access customer data, your app needs special approval.</p>
                  <p>Learn more: <a href="https://shopify.dev/docs/apps/launch/protected-customer-data" target="_blank" rel="noopener noreferrer">Protected Customer Data Documentation</a></p>
                </div>
              )}
            </Banner>
          </Layout.Section>
        </Layout>
      </Page>
    );
  }

  console.log("🔍 Applied filters:", filteredCustomers);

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
                    autoComplete="off"
                    clearButton
                    onClearButtonClick={() => setSearchValue("")}
                  />
                </div>
                
                <Filters
                  queryValue=""
                  filters={filters}
                  appliedFilters={appliedFilters}
                  onQueryChange={() => {}}
                  onQueryClear={() => {}}
                  onClearAll={() => {}}
                />

                <ResourceList
                  resourceName={{ singular: "customer", plural: "customers" }}
                  items={filteredCustomers.map((customer: any) => ({
                    id: customer.id,
                    firstName: customer.firstName,
                    lastName: customer.lastName,
                    email: customer.email,
                    phone: customer.phone,
                    createdAt: customer.createdAt,
                    state: customer.state,
                    totalSpent: customer.amountSpent?.amount,
                    ordersCount: customer.numberOfOrders,
                    defaultAddress: customer.defaultAddress,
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
                              <Text variant="bodySm" tone="subdued" as="p">
                                {email}
                              </Text>
                            </div>
                            {phone && (
                              <div style={{ marginTop: 2 }}>
                                <Text variant="bodySm" tone="subdued" as="p">
                                  {phone}
                                </Text>
                              </div>
                            )}
                            {defaultAddress && (
                              <div style={{ marginTop: 2 }}>
                                <Text variant="bodySm" tone="subdued" as="p">
                                  {defaultAddress.city}, {defaultAddress.province} {defaultAddress.country}
                                </Text>
                              </div>
                            )}
                            <div style={{ marginTop: 8, display: "flex", gap: "8px", alignItems: "center" }}>
                              {getStatusBadge(state)}
                              <Text variant="bodySm" tone="subdued" as="p">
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
