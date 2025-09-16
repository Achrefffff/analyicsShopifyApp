// app/routes/api.events.jsx - Version avec debug amélioré
import { json } from "@remix-run/node";
import { EventsService } from "../services/eventsService";

// Headers CORS réutilisables
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, X-Shopify-Shop-Domain, ngrok-skip-browser-warning",
};

// Gestion des requêtes POST pour les événements Shopify
export async function action({ request }) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: CORS_HEADERS,
    });
  }

  if (request.method !== "POST") {
    return json(
      { error: "Method not allowed" },
      { status: 405, headers: CORS_HEADERS },
    );
  }

  try {
    const shopDomain = request.headers.get("X-Shopify-Shop-Domain");
    const contentType = request.headers.get("Content-Type");

    if (!contentType?.includes("application/json")) {
      return json(
        { error: "Content-Type must be application/json" },
        { status: 400, headers: CORS_HEADERS },
      );
    }

    const eventData = await request.json();

    if (!eventData.eventType || !eventData.visitorId) {
      return json(
        { error: "Missing required fields: eventType and visitorId" },
        { status: 400, headers: CORS_HEADERS },
      );
    }

    console.log(`📊 [EventsAPI] Réception événement: ${eventData.eventType}`, {
      visitorId: eventData.visitorId,
      shopDomain,
      timestamp: eventData.timestamp,
    });

    const eventsService = new EventsService();
    const result = await eventsService.processEvent(eventData, shopDomain);

    return json(
      { success: true, eventId: result.eventId, processed: true },
      { headers: CORS_HEADERS },
    );
  } catch (error) {
    console.error("❌ [EventsAPI] Erreur lors du traitement:", error);
    return json(
      {
        error: "Internal server error",
        details:
          process.env.NODE_ENV === "development" ? error.message : undefined,
      },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}

// Gestion des requêtes GET avec debug amélioré
export async function loader({ request }) {
  try {
    const url = new URL(request.url);
    const action = url.searchParams.get("action");
    const shopDomain =
      url.searchParams.get("shop") ||
      request.headers.get("X-Shopify-Shop-Domain");

    console.log("🔍 [EventsAPI Loader] Requête reçue:", {
      action,
      shopDomain,
      url: url.toString(),
      searchParams: Object.fromEntries(url.searchParams.entries()),
    });

    // === DASHBOARD OVERVIEW (principal) ===
    if (action === "dashboard-overview") {
      if (!shopDomain) {
        console.log(
          "❌ [EventsAPI] Shop domain manquant pour dashboard-overview",
        );
        return json(
          { error: "Shop domain is required" },
          { status: 400, headers: CORS_HEADERS },
        );
      }

      try {
        console.log(
          "📊 [EventsAPI] Traitement dashboard-overview pour:",
          shopDomain,
        );

        const startDate = url.searchParams.get("startDate");
        const endDate = url.searchParams.get("endDate");
        const includeTimeSeries =
          url.searchParams.get("includeTimeSeries") !== "false";
        const includeTopProducts =
          url.searchParams.get("includeTopProducts") !== "false";
        const includeRecentActivity =
          url.searchParams.get("includeRecentActivity") !== "false";

        const dateRange =
          startDate || endDate ? { start: startDate, end: endDate } : null;

        console.log("🔧 [EventsAPI] Paramètres dashboard:", {
          dateRange,
          includeTimeSeries,
          includeTopProducts,
          includeRecentActivity,
        });

        const eventsService = new EventsService();

        // Vérification que EventsService existe et a les bonnes méthodes
        if (!eventsService.getDashboardOverview) {
          console.error(
            "❌ [EventsAPI] getDashboardOverview n'existe pas sur EventsService",
          );
          throw new Error("Service method not available");
        }

        const dashboardData = await eventsService.getDashboardOverview(
          shopDomain,
          {
            dateRange,
            includeTimeSeries,
            includeTopProducts,
            includeRecentActivity,
          },
        );

        console.log("✅ [EventsAPI] Dashboard data généré:", {
          keys: Object.keys(dashboardData || {}),
          totalEvents: dashboardData?.totalEvents,
          uniqueVisitors: dashboardData?.uniqueVisitors,
        });

        return json(dashboardData, { headers: CORS_HEADERS });
      } catch (dashboardError) {
        console.error(
          "💥 [EventsAPI] Erreur dans dashboard-overview:",
          dashboardError,
        );

        // Fallback: retourner des stats basiques
        try {
          console.log(
            "🔄 [EventsAPI] Tentative de fallback avec stats basiques",
          );
          const eventsService = new EventsService();
          const basicStats =
            await eventsService.storage.getGlobalStats(shopDomain);

          console.log("📊 [EventsAPI] Stats basiques récupérées:", basicStats);

          return json(
            {
              totalEvents: basicStats.totalEvents || 0,
              uniqueVisitors: basicStats.uniqueVisitors || 0,
              eventsByType: basicStats.eventsByType || {},
              topProducts: basicStats.topProducts || [],
              recentActivity: basicStats.recentActivity || [],
              conversionMetrics: basicStats.conversionMetrics || {},
              lastUpdated: new Date().toISOString(),
              fallbackUsed: true,
            },
            { headers: CORS_HEADERS },
          );
        } catch (fallbackError) {
          console.error("💥 [EventsAPI] Fallback échoué aussi:", fallbackError);
          return json(
            {
              error: "Service temporarily unavailable",
              details:
                process.env.NODE_ENV === "development"
                  ? dashboardError.message
                  : undefined,
            },
            { status: 500, headers: CORS_HEADERS },
          );
        }
      }
    }

    // === STATS SUMMARY (simple) ===
    if (action === "stats-summary") {
      if (!shopDomain) {
        return json(
          { error: "Shop domain is required" },
          { status: 400, headers: CORS_HEADERS },
        );
      }

      try {
        console.log(
          "📈 [EventsAPI] Traitement stats-summary pour:",
          shopDomain,
        );

        const startDate = url.searchParams.get("startDate");
        const endDate = url.searchParams.get("endDate");
        const dateRange =
          startDate || endDate ? { start: startDate, end: endDate } : null;

        const eventsService = new EventsService();
        const globalStats = await eventsService.storage.getGlobalStats(
          shopDomain,
          dateRange,
        );

        console.log("📊 [EventsAPI] Stats brutes:", globalStats);

        // Formatage simple si pas de méthode de formatage
        const formattedStats = eventsService.formatStatsForDashboard
          ? eventsService.formatStatsForDashboard(globalStats)
          : globalStats;

        const result = {
          ...formattedStats,
          metadata: {
            shopDomain,
            dateRange,
            generatedAt: new Date().toISOString(),
          },
        };

        console.log("✅ [EventsAPI] Stats formatées:", result);

        return json(result, { headers: CORS_HEADERS });
      } catch (statsError) {
        console.error("💥 [EventsAPI] Erreur stats-summary:", statsError);
        return json(
          {
            totalEvents: 0,
            uniqueVisitors: 0,
            eventsByType: {},
            error: "Stats unavailable",
            details:
              process.env.NODE_ENV === "development"
                ? statsError.message
                : undefined,
          },
          { status: 200, headers: CORS_HEADERS },
        ); // 200 car on retourne des données par défaut
      }
    }

    // === KPI METRICS ===
    if (action === "kpi-metrics") {
      if (!shopDomain) {
        return json(
          { error: "Shop domain is required" },
          { status: 400, headers: CORS_HEADERS },
        );
      }

      try {
        const startDate = url.searchParams.get("startDate");
        const endDate = url.searchParams.get("endDate");
        const dateRange =
          startDate || endDate ? { start: startDate, end: endDate } : null;

        const eventsService = new EventsService();

        // Vérification si la méthode existe
        if (!eventsService.getKPIMetrics) {
          // Fallback avec stats basiques
          const globalStats = await eventsService.storage.getGlobalStats(
            shopDomain,
            dateRange,
          );
          return json(
            {
              kpis: {
                totalEvents: globalStats.totalEvents || 0,
                uniqueVisitors: globalStats.uniqueVisitors || 0,
                topProducts: globalStats.topProducts || [],
              },
            },
            { headers: CORS_HEADERS },
          );
        }

        const kpiMetrics = await eventsService.getKPIMetrics(
          shopDomain,
          dateRange,
        );
        return json({ kpis: kpiMetrics }, { headers: CORS_HEADERS });
      } catch (kpiError) {
        console.error("💥 [EventsAPI] Erreur KPI:", kpiError);
        return json(
          {
            kpis: { totalEvents: 0, uniqueVisitors: 0 },
            error: "KPI unavailable",
          },
          { headers: CORS_HEADERS },
        );
      }
    }

    // === AUTRES ENDPOINTS (inchangés mais avec plus de logs) ===
    if (action === "recent-activity") {
      if (!shopDomain) {
        return json(
          { error: "Shop domain is required" },
          { status: 400, headers: CORS_HEADERS },
        );
      }

      try {
        const limit = parseInt(url.searchParams.get("limit")) || 10;
        const eventsService = new EventsService();
        const globalStats =
          await eventsService.storage.getGlobalStats(shopDomain);

        console.log("🕒 [EventsAPI] Recent activity:", {
          count: globalStats.recentActivity?.length || 0,
          limit,
        });

        return json(
          {
            recentActivity: (globalStats.recentActivity || []).slice(0, limit),
            total: globalStats.totalEvents || 0,
          },
          { headers: CORS_HEADERS },
        );
      } catch (error) {
        console.error("💥 [EventsAPI] Erreur recent-activity:", error);
        return json(
          { recentActivity: [], total: 0, error: "Service unavailable" },
          { headers: CORS_HEADERS },
        );
      }
    }

    if (action === "top-products") {
      if (!shopDomain) {
        return json(
          { error: "Shop domain is required" },
          { status: 400, headers: CORS_HEADERS },
        );
      }

      try {
        const limit = parseInt(url.searchParams.get("limit")) || 10;
        const eventsService = new EventsService();
        const topProducts = await eventsService.storage.getTopProductsByViews(
          shopDomain,
          limit,
        );

        console.log("🏆 [EventsAPI] Top products:", {
          count: topProducts?.length || 0,
          limit,
        });

        return json(
          { topProducts: topProducts || [], limit, shopDomain },
          { headers: CORS_HEADERS },
        );
      } catch (error) {
        console.error("💥 [EventsAPI] Erreur top-products:", error);
        return json(
          { topProducts: [], error: "Service unavailable" },
          { headers: CORS_HEADERS },
        );
      }
    }

    // === HEALTH CHECK (par défaut) ===
    console.log("🩺 [EventsAPI] Health check demandé");

    return json(
      {
        status: "healthy",
        service: "shopify-events-api",
        timestamp: new Date().toISOString(),
        version: "1.0.0-debug",
        availableActions: [
          "dashboard-overview",
          "stats-summary",
          "kpi-metrics",
          "recent-activity",
          "top-products",
        ],
        debug: {
          requestUrl: url.toString(),
          searchParams: Object.fromEntries(url.searchParams.entries()),
          headers: Object.fromEntries(request.headers.entries()),
        },
      },
      { headers: CORS_HEADERS },
    );
  } catch (error) {
    console.error("💥 [EventsAPI] Erreur globale dans le loader:", error);
    return json(
      {
        error: "Internal server error",
        details:
          process.env.NODE_ENV === "development" ? error.message : undefined,
        stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
      },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}
