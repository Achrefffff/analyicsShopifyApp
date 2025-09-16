// app/hooks/useDashboardData.js - Version avec debug complet
import { useState, useEffect, useCallback } from "react";

export const useDashboardData = (shopDomain, options = {}) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const {
    dateRange = null,
    autoRefresh = false,
    refreshInterval = 30000,
    includeTimeSeries = true,
    includeTopProducts = true,
    includeRecentActivity = true,
  } = options;

  // Fonction pour construire l'URL avec les paramètres
  const buildApiUrl = useCallback(
    (action, additionalParams = {}) => {
      const params = new URLSearchParams({
        action,
        shop: shopDomain,
        ...additionalParams,
      });

      if (dateRange?.start) params.append("startDate", dateRange.start);
      if (dateRange?.end) params.append("endDate", dateRange.end);

      return `/api/events?${params.toString()}`;
    },
    [shopDomain, dateRange],
  );

  // Version avec debug complet
  const fetchDashboardOverview = useCallback(async () => {
    if (!shopDomain) {
      console.log("⚠️ [useDashboardData] Pas de shopDomain fourni");
      setLoading(false);
      return;
    }

    try {
      console.log(
        "🔄 [useDashboardData] Début de la récupération pour:",
        shopDomain,
      );
      setLoading(true);
      setError(null);

      const url = buildApiUrl("dashboard-overview", {
        includeTimeSeries: includeTimeSeries.toString(),
        includeTopProducts: includeTopProducts.toString(),
        includeRecentActivity: includeRecentActivity.toString(),
      });

      console.log("🔗 [useDashboardData] URL construite:", url);

      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Shop-Domain": shopDomain,
        },
      });

      console.log("📡 [useDashboardData] Réponse reçue:", {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok,
        headers: Object.fromEntries(response.headers.entries()),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("❌ [useDashboardData] Erreur HTTP:", {
          status: response.status,
          statusText: response.statusText,
          body: errorText,
        });
        throw new Error(
          `HTTP ${response.status}: ${response.statusText} - ${errorText}`,
        );
      }

      const responseText = await response.text();
      console.log(
        "📝 [useDashboardData] Texte de réponse brut:",
        responseText.substring(0, 500),
      );

      let dashboardData;
      try {
        dashboardData = JSON.parse(responseText);
      } catch (parseError) {
        console.error(
          "❌ [useDashboardData] Erreur de parsing JSON:",
          parseError,
        );
        throw new Error(`Erreur de parsing JSON: ${parseError.message}`);
      }

      console.log("✅ [useDashboardData] Données parsées:", {
        keys: Object.keys(dashboardData),
        totalEvents: dashboardData.totalEvents,
        uniqueVisitors: dashboardData.uniqueVisitors,
        hasEventsByType: !!dashboardData.eventsByType,
        hasTopProducts: !!dashboardData.topProducts,
        hasRecentActivity: !!dashboardData.recentActivity,
      });

      setData(dashboardData);
      setLastUpdated(new Date().toISOString());
    } catch (err) {
      console.error("❌ [useDashboardData] Erreur complète:", {
        message: err.message,
        stack: err.stack,
        name: err.name,
      });
      setError(err.message);
    } finally {
      console.log(
        "🏁 [useDashboardData] Fin de la récupération, loading = false",
      );
      setLoading(false);
    }
  }, [
    shopDomain,
    buildApiUrl,
    includeTimeSeries,
    includeTopProducts,
    includeRecentActivity,
  ]);

  // Test de connectivité API simple
  const testApiConnection = useCallback(async () => {
    try {
      console.log("🧪 [useDashboardData] Test de connectivité API...");

      // Test 1: Health check basique
      const healthResponse = await fetch("/api/events");
      console.log("🩺 Health check:", {
        status: healthResponse.status,
        ok: healthResponse.ok,
      });

      if (healthResponse.ok) {
        const healthData = await healthResponse.json();
        console.log("🩺 Health data:", healthData);
      }

      // Test 2: Essai direct de l'endpoint stats-summary (plus simple)
      const statsUrl = buildApiUrl("stats-summary");
      console.log("📊 Test stats-summary:", statsUrl);

      const statsResponse = await fetch(statsUrl, {
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Shop-Domain": shopDomain,
        },
      });

      if (statsResponse.ok) {
        const statsData = await statsResponse.json();
        console.log("📊 Stats data:", statsData);

        // Si stats-summary marche, utilisons ça temporairement
        if (statsData && typeof statsData === "object") {
          console.log(
            "🔄 [useDashboardData] Utilisation des stats-summary comme fallback",
          );
          setData(statsData);
          setLastUpdated(new Date().toISOString());
          setLoading(false);
          return;
        }
      }
    } catch (testError) {
      console.error("❌ Test API échoué:", testError);
    }
  }, [shopDomain, buildApiUrl]);

  // Rafraîchissement manuel avec test
  const refresh = useCallback(() => {
    console.log("🔄 [useDashboardData] Refresh manuel demandé");
    fetchDashboardOverview();
  }, [fetchDashboardOverview]);

  // Fonction de debug pour tester différents endpoints
  const debugApi = useCallback(async () => {
    const endpoints = [
      "stats-summary",
      "kpi-metrics",
      "recent-activity",
      "top-products",
    ];

    for (const endpoint of endpoints) {
      try {
        const url = buildApiUrl(endpoint);
        console.log(`🧪 Test ${endpoint}:`, url);

        const response = await fetch(url, {
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Shop-Domain": shopDomain,
          },
        });

        console.log(`📡 ${endpoint} response:`, {
          status: response.status,
          ok: response.ok,
        });

        if (response.ok) {
          const data = await response.json();
          console.log(`✅ ${endpoint} data:`, data);
        } else {
          const errorText = await response.text();
          console.log(`❌ ${endpoint} error:`, errorText);
        }
      } catch (error) {
        console.error(`💥 ${endpoint} exception:`, error);
      }
    }
  }, [shopDomain, buildApiUrl]);

  // Effet principal
  useEffect(() => {
    console.log("🚀 [useDashboardData] useEffect principal déclenché:", {
      shopDomain,
      dateRange,
    });

    if (shopDomain) {
      // Essayons d'abord le test de connectivité, puis la récupération normale
      testApiConnection().then(() => {
        // Si le test n'a pas déjà chargé les données, essayons l'endpoint principal
        if (loading) {
          fetchDashboardOverview();
        }
      });
    } else {
      setLoading(false);
      setError("Shop domain is required");
    }
  }, [shopDomain, dateRange]); // Retirer fetchDashboardOverview d'ici pour éviter les boucles

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh || !shopDomain) return;

    console.log(
      `⏰ [useDashboardData] Auto-refresh configuré: ${refreshInterval}ms`,
    );
    const interval = setInterval(() => {
      console.log("⏰ Auto-refresh déclenché");
      fetchDashboardOverview();
    }, refreshInterval);

    return () => {
      console.log("⏰ Nettoyage auto-refresh");
      clearInterval(interval);
    };
  }, [autoRefresh, refreshInterval, shopDomain]);

  // Ajout d'une fonction de debug exposée
  const debug = useCallback(() => {
    console.log("🐛 [useDashboardData] État actuel:", {
      shopDomain,
      loading,
      error,
      hasData: !!data,
      dataKeys: data ? Object.keys(data) : null,
      lastUpdated,
    });
    debugApi();
  }, [shopDomain, loading, error, data, lastUpdated, debugApi]);

  return {
    // Données principales
    data,
    loading,
    error,
    lastUpdated,

    // Actions
    refresh,
    debug, // Nouvelle fonction de debug

    // Utilitaires
    isReady: !loading && !error && data,
    isEmpty: !loading && !error && (!data || data.totalEvents === 0),
  };
};
