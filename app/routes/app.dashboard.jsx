import { useLoaderData, useFetcher } from "@remix-run/react";
import { useEffect } from "react";
import {
  Page,
  Card,
  Text,
  Layout,
  Grid,
  Badge,
  DataTable,
  Button,
  BlockStack,
  InlineStack,
  Divider,
  ProgressBar,
  Box,
  Banner,
  EmptyState,
  Spinner,
} from "@shopify/polaris";
import { EventsService } from "../services/eventsService";
import { exportDashboardToCSV } from "../utils/csvExport";

export const loader = async ({ request }) => {
  try {
    const eventsService = new EventsService();
    const data = await eventsService.getDashboardOverview(
      "ooauth-test.myshopify.com",
    );
    const abandonedCarts = await eventsService.getAbandonedCartsAnalysis(
      "ooauth-test.myshopify.com",
      1,
    );
    return { data: { ...data, abandonedCarts }, error: null };
  } catch (error) {
    return { data: null, error: error.message };
  }
};

export default function DashboardRoute() {
  const initialData = useLoaderData();
  const fetcher = useFetcher();
  
  const { data, error } = fetcher.data || initialData;

  useEffect(() => {
    const interval = setInterval(() => {
      fetcher.load("/app/dashboard");
    }, 30000);
    
    return () => clearInterval(interval);
  }, [fetcher]);

  const exportToCSV = () => exportDashboardToCSV(data);

  if (error) {
    return (
      <Page title="Dashboard">
        <Layout>
          <Layout.Section>
            <Banner status="critical">
              <p>
                Une erreur s'est produite lors du chargement des données :{" "}
                {error}
              </p>
            </Banner>
          </Layout.Section>
        </Layout>
      </Page>
    );
  }

  if (!data) {
    return (
      <Page title="Dashboard Analytics">
        <Layout>
          <Layout.Section>
            <Card>
              <Box padding="800">
                <InlineStack align="center" gap="300">
                  <Spinner size="large" />
                  <Text variant="bodyLg" as="p">
                    Chargement des données analytics...
                  </Text>
                </InlineStack>
              </Box>
            </Card>
          </Layout.Section>
        </Layout>
      </Page>
    );
  }

  const totalEvents = data?.overview?.totalEvents || data?.totalEvents || 0;
  const uniqueVisitors =
    data?.overview?.uniqueVisitors || data?.uniqueVisitors || 0;
  const productViews = data?.eventsByType?.product_viewed || 0;
  const completedOrders = data?.eventsByType?.checkout_completed || 0;
  const conversionRate = data?.conversionMetrics?.overallConversion || 0;
  const abandonedCarts = data?.abandonedCarts?.totalAbandoned || 0;
  const abandonmentRate = data?.abandonedCarts?.abandonmentRate || 0;
  
  const nudgeShown = data?.eventsByType?.nudge_shown || 0;
  const nudgeDismissed = data?.eventsByType?.nudge_dismissed || 0;
  const nudgeConverted = data?.eventsByType?.nudge_converted || 0;
  const nudgeEffectiveness = nudgeShown > 0 ? ((nudgeConverted / nudgeShown) * 100).toFixed(2) : '0.00';

  const getTrendIcon = (value) => {
    if (value > 0) return "↗️";
    if (value < 0) return "↘️";
    return "→";
  };

  const getTrendColor = (value) => {
    if (value > 0) return "success";
    if (value < 0) return "critical";
    return "subdued";
  };

  const recentActivityRows = (data?.recentActivity || []).map((activity) => [
    <InlineStack gap="200" align="center" key={`event-${activity.id}`}>
      <Text variant="bodySm" as="span">
        {activity.eventType === "product_viewed"
          ? "👁️"
          : activity.eventType === "checkout_started"
            ? "🛒"
            : activity.eventType === "checkout_completed"
              ? "✅"
              : "📊"}
      </Text>
      <Text variant="bodyMd" as="span">
        {activity.eventType}
      </Text>
    </InlineStack>,
    <Text variant="bodyMd" as="span">
      {new Date(activity.timestamp).toISOString().slice(0, 16).replace("T", " ")}
    </Text>,
    <Text variant="bodyMd" as="span" tone="subdued">
      {activity.visitorId?.substring(0, 8)}...
    </Text>,
    <Badge
      tone={
        activity.eventType.includes("completed") || activity.eventType === "nudge_converted"
          ? "success"
          : activity.eventType === "nudge_dismissed"
            ? "critical"
            : activity.eventType === "nudge_shown"
              ? "warning"
              : activity.eventType.includes("started")
                ? "warning"
                : "info"
      }
    >
      {activity.eventType.replace(/_/g, " ")}
    </Badge>,
  ]);

  const topProductsRows = (data?.topProducts || []).map((product, index) => {
    const maxViews = data?.topProducts?.[0]?.views || 1;
    const progressPercentage = (product.views / maxViews) * 100;

    return [
      <InlineStack gap="200" align="center" key={`product-${product.id}`}>
        <Text variant="bodySm" as="span">
          {index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : "📦"}
        </Text>
        <Box maxWidth="200px">
          <Text variant="bodyMd" as="span" truncate>
            {product.title}
          </Text>
        </Box>
      </InlineStack>,
      <Text variant="bodyMd" as="span" fontWeight="semibold">
        {product.views.toLocaleString()}
      </Text>,
      <Box minWidth="100px">
        <ProgressBar
          progress={progressPercentage}
          size="small"
          tone={index < 3 ? "success" : "info"}
        />
      </Box>,
    ];
  });



  return (
    <Page
      title="Analytics Dashboard"
      subtitle="Dashboard des analytics en temps réel"
      primaryAction={{
        content: "Exporter CSV",
        onAction: exportToCSV,
      }}
      secondaryActions={[
        {
          content: fetcher.state === "loading" ? "Actualisation..." : "Actualiser",
          onAction: () => fetcher.load("/app/dashboard"),
          loading: fetcher.state === "loading",
        },
      ]}
    >
      <Layout>
        {/* Alerte pour les paniers abandonnés si nécessaire */}
        {abandonedCarts > 0 && (
          <Layout.Section>
            <Banner
              status="warning"
              action={{
                content: "Voir les détails",
                onAction: () => console.log("Navigate to abandoned carts"),
              }}
            >
              <p>
                <strong>{abandonedCarts} paniers abandonnés</strong> détectés
                avec un taux d'abandon de {abandonmentRate}%. Une intervention
                pourrait récupérer ces ventes potentielles.
              </p>
            </Banner>
          </Layout.Section>
        )}

        {/* Métriques principales */}
        <Layout.Section>
          <Grid>
            <Grid.Cell columnSpan={{ xs: 6, sm: 3, md: 3, lg: 3, xl: 3 }}>
              <Card>
                <BlockStack gap="200">
                  <InlineStack align="space-between">
                    <Text variant="bodyMd" as="p" tone="subdued">
                      Événements totaux
                    </Text>
                  </InlineStack>
                  <InlineStack align="space-between" blockAlign="end">
                    <Text variant="heading2xl" as="h2">
                      {totalEvents.toLocaleString()}
                    </Text>
                    <InlineStack gap="100" blockAlign="center">
                      <Text variant="bodyMd" as="span" tone={getTrendColor(5)}>
                        {getTrendIcon(5)} 5%
                      </Text>
                    </InlineStack>
                  </InlineStack>
                </BlockStack>
              </Card>
            </Grid.Cell>

            <Grid.Cell columnSpan={{ xs: 6, sm: 3, md: 3, lg: 3, xl: 3 }}>
              <Card>
                <BlockStack gap="200">
                  <InlineStack align="space-between">
                    <Text variant="bodyMd" as="p" tone="subdued">
                      Visiteurs uniques
                    </Text>
                  </InlineStack>
                  <InlineStack align="space-between" blockAlign="end">
                    <Text variant="heading2xl" as="h2">
                      {uniqueVisitors.toLocaleString()}
                    </Text>
                    <InlineStack gap="100" blockAlign="center">
                      <Text variant="bodyMd" as="span" tone={getTrendColor(12)}>
                        {getTrendIcon(12)} 12%
                      </Text>
                    </InlineStack>
                  </InlineStack>
                </BlockStack>
              </Card>
            </Grid.Cell>

            <Grid.Cell columnSpan={{ xs: 6, sm: 3, md: 3, lg: 3, xl: 3 }}>
              <Card>
                <BlockStack gap="200">
                  <InlineStack align="space-between">
                    <Text variant="bodyMd" as="p" tone="subdued">
                      Vues produits
                    </Text>
                  </InlineStack>
                  <InlineStack align="space-between" blockAlign="end">
                    <Text variant="heading2xl" as="h2">
                      {productViews.toLocaleString()}
                    </Text>
                    <InlineStack gap="100" blockAlign="center">
                      <Text variant="bodyMd" as="span" tone={getTrendColor(8)}>
                        {getTrendIcon(8)} 8%
                      </Text>
                    </InlineStack>
                  </InlineStack>
                </BlockStack>
              </Card>
            </Grid.Cell>

            <Grid.Cell columnSpan={{ xs: 6, sm: 3, md: 3, lg: 3, xl: 3 }}>
              <Card>
                <BlockStack gap="200">
                  <InlineStack align="space-between">
                    <Text variant="bodyMd" as="p" tone="subdued">
                      Commandes finalisées
                    </Text>
                  </InlineStack>
                  <InlineStack align="space-between" blockAlign="end">
                    <Text variant="heading2xl" as="h2" tone="success">
                      {completedOrders.toLocaleString()}
                    </Text>
                    <InlineStack gap="100" blockAlign="center">
                      <Text variant="bodyMd" as="span" tone={getTrendColor(15)}>
                        {getTrendIcon(15)} 15%
                      </Text>
                    </InlineStack>
                  </InlineStack>
                </BlockStack>
              </Card>
            </Grid.Cell>
          </Grid>
        </Layout.Section>

        {/* Métriques de performance */}
        <Layout.Section>
          <Grid>
            <Grid.Cell columnSpan={{ xs: 6, sm: 4, md: 4, lg: 4, xl: 4 }}>
              <Card>
                <BlockStack gap="300">
                  <InlineStack align="space-between">
                    <Text variant="headingMd" as="h3">
                      Taux de conversion
                    </Text>
                    <Text variant="bodyLg" as="span">
                      📈
                    </Text>
                  </InlineStack>
                  <BlockStack gap="200">
                    <Text variant="heading2xl" as="h2" tone="success">
                      {conversionRate}%
                    </Text>
                    <ProgressBar
                      progress={parseFloat(conversionRate)}
                      size="medium"
                      tone="success"
                    />
                    <Text variant="bodyMd" as="p" tone="subdued">
                      Visiteurs qui finalisent un achat
                    </Text>
                  </BlockStack>
                </BlockStack>
              </Card>
            </Grid.Cell>

            <Grid.Cell columnSpan={{ xs: 6, sm: 4, md: 4, lg: 4, xl: 4 }}>
              <Card>
                <BlockStack gap="300">
                  <InlineStack align="space-between">
                    <Text variant="headingMd" as="h3">
                      Paniers abandonnés
                    </Text>
                    <Text variant="bodyLg" as="span">
                      🛒
                    </Text>
                  </InlineStack>
                  <BlockStack gap="200">
                    <Text variant="heading2xl" as="h2" tone="critical">
                      {abandonedCarts.toLocaleString()}
                    </Text>
                    <Text variant="bodyMd" as="p" tone="subdued">
                      Opportunités de récupération
                    </Text>
                  </BlockStack>
                </BlockStack>
              </Card>
            </Grid.Cell>

            <Grid.Cell columnSpan={{ xs: 6, sm: 4, md: 4, lg: 4, xl: 4 }}>
              <Card>
                <BlockStack gap="300">
                  <InlineStack align="space-between">
                    <Text variant="headingMd" as="h3">
                      Taux d'abandon
                    </Text>
                    <Text variant="bodyLg" as="span">
                      ⚠️
                    </Text>
                  </InlineStack>
                  <BlockStack gap="200">
                    <Text variant="heading2xl" as="h2" tone="warning">
                      {abandonmentRate}%
                    </Text>
                    <ProgressBar
                      progress={parseFloat(abandonmentRate)}
                      size="medium"
                      tone="warning"
                    />
                    <Text variant="bodyMd" as="p" tone="subdued">
                      Paniers non convertis
                    </Text>
                  </BlockStack>
                </BlockStack>
              </Card>
            </Grid.Cell>
          </Grid>
        </Layout.Section>

        {/* Tableaux de données */}
        <Layout.Section>
          <Grid>
            <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 6, lg: 6, xl: 6 }}>
              <Card>
                <BlockStack gap="300">
                  <InlineStack align="space-between">
                    <Text variant="headingMd" as="h3">
                      Activité récente
                    </Text>
                    <Button size="slim" variant="plain">
                      Voir tout
                    </Button>
                  </InlineStack>
                  <Divider />
                  <Box>
                    {recentActivityRows.length > 0 ? (
                      <div
                        style={{
                          height: "350px",
                          overflowY: "auto",
                          border: "1px solid var(--p-color-border-subdued)",
                          borderRadius: "8px",
                        }}
                      >
                        <DataTable
                          columnContentTypes={["text", "text", "text", "text"]}
                          headings={["Événement", "Date", "Visiteur", "Statut"]}
                          rows={recentActivityRows}
                          truncate
                          hoverable
                        />
                      </div>
                    ) : (
                      <EmptyState
                        image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
                        heading="Aucune activité récente"
                      >
                        <p>
                          Les événements récents apparaîtront ici une fois que
                          des visiteurs interagiront avec votre boutique.
                        </p>
                      </EmptyState>
                    )}
                  </Box>
                </BlockStack>
              </Card>
            </Grid.Cell>

            <Grid.Cell columnSpan={{ xs: 6, sm: 6, md: 6, lg: 6, xl: 6 }}>
              <Card>
                <BlockStack gap="300">
                  <InlineStack align="space-between">
                    <Text variant="headingMd" as="h3">
                      Produits populaires
                    </Text>
                    <Button size="slim" variant="plain">
                      Analyser
                    </Button>
                  </InlineStack>
                  <Divider />
                  <Box>
                    {topProductsRows.length > 0 ? (
                      <div
                        style={{
                          height: "350px",
                          overflowY: "auto",
                          border: "1px solid var(--p-color-border-subdued)",
                          borderRadius: "8px",
                        }}
                      >
                        <DataTable
                          columnContentTypes={["text", "numeric", "text"]}
                          headings={["Produit", "Vues", "Popularité"]}
                          rows={topProductsRows}
                          truncate
                          hoverable
                        />
                      </div>
                    ) : (
                      <EmptyState
                        image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
                        heading="Aucune donnée produit"
                      >
                        <p>
                          Les statistiques des produits les plus consultés
                          apparaîtront ici.
                        </p>
                      </EmptyState>
                    )}
                  </Box>
                </BlockStack>
              </Card>
            </Grid.Cell>
          </Grid>
        </Layout.Section>

        {/* Métriques Nudge Recovery */}
        {nudgeShown > 0 && (
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd" as="h3">
                  📢 Performance Cart Recovery
                </Text>
                <Grid>
                  <Grid.Cell columnSpan={{ xs: 6, sm: 4, md: 4, lg: 4, xl: 4 }}>
                    <BlockStack gap="200">
                      <Text variant="bodyMd" as="p" tone="subdued">
                        Nudges affichés
                      </Text>
                      <Text variant="heading2xl" as="h2">
                        {nudgeShown.toLocaleString()}
                      </Text>
                    </BlockStack>
                  </Grid.Cell>
                  <Grid.Cell columnSpan={{ xs: 6, sm: 4, md: 4, lg: 4, xl: 4 }}>
                    <BlockStack gap="200">
                      <Text variant="bodyMd" as="p" tone="subdued">
                        Nudges convertis
                      </Text>
                      <Text variant="heading2xl" as="h2" tone="success">
                        {nudgeConverted.toLocaleString()}
                      </Text>
                    </BlockStack>
                  </Grid.Cell>
                  <Grid.Cell columnSpan={{ xs: 6, sm: 4, md: 4, lg: 4, xl: 4 }}>
                    <BlockStack gap="200">
                      <Text variant="bodyMd" as="p" tone="subdued">
                        Efficacité
                      </Text>
                      <Text variant="heading2xl" as="h2" tone="success">
                        {nudgeEffectiveness}%
                      </Text>
                    </BlockStack>
                  </Grid.Cell>
                </Grid>
              </BlockStack>
            </Card>
          </Layout.Section>
        )}

        {/* Section paniers abandonnés détaillée */}
        {data?.abandonedCarts?.abandonedCarts?.length > 0 && (
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <InlineStack align="space-between">
                  <BlockStack gap="100">
                    <Text variant="headingMd" as="h3">
                      Paniers abandonnés récents
                    </Text>
                    <Text variant="bodyMd" as="p" tone="subdued">
                      Intervenez rapidement pour récupérer ces ventes
                      potentielles
                    </Text>
                  </BlockStack>
                  <Button variant="primary" size="slim">
                    Campagne de récupération
                  </Button>
                </InlineStack>
                <Divider />
                <DataTable
                  columnContentTypes={["text", "text", "text", "text"]}
                  headings={[
                    "Visiteur",
                    "Abandonné depuis",
                    "Priorité",
                    "Actions",
                  ]}
                  rows={data.abandonedCarts.abandonedCarts.map((cart) => [
                    <InlineStack
                      gap="200"
                      align="center"
                      key={`cart-${cart.visitorId}`}
                    >
                      <Text variant="bodySm" as="span">
                        👤
                      </Text>
                      <Text variant="bodyMd" as="span" fontWeight="medium">
                        {cart.visitorId?.substring(0, 8)}...
                      </Text>
                    </InlineStack>,
                    <Text variant="bodyMd" as="span">
                      {cart.minutesAgo} minutes
                    </Text>,
                    <Badge
                      tone={
                        cart.recoveryPriority === "high"
                          ? "critical"
                          : cart.recoveryPriority === "medium"
                            ? "warning"
                            : "info"
                      }
                    >
                      {cart.recoveryPriority === "high"
                        ? "Haute"
                        : cart.recoveryPriority === "medium"
                          ? "Moyenne"
                          : "Faible"}
                    </Badge>,
                    <Button size="slim" variant="plain">
                      Relancer
                    </Button>,
                  ])}
                  hoverable
                />
              </BlockStack>
            </Card>
          </Layout.Section>
        )}
      </Layout>
    </Page>
  );
}
