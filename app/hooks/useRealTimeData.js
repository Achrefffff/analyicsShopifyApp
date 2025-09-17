import { useState, useEffect, useCallback, useRef } from "react";

/**
 * Hook pour gérer les données en temps réel
 * Gère les mises à jour automatiques et les notifications d'activité
 */
export const useRealTimeData = (shopDomain, options = {}) => {
  const [recentActivity, setRecentActivity] = useState([]);
  const [liveStats, setLiveStats] = useState({
    activeVisitors: 0,
    eventsLastMinute: 0,
    eventsLastHour: 0,
    trending: [],
  });
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);

  const intervalRef = useRef(null);
  const retryCountRef = useRef(0);

  const {
    refreshInterval = 10000,
    maxRetries = 3,
    activityLimit = 20,
    enabled = true,
    onNewActivity = null, 
  } = options;

  const buildActivityUrl = useCallback(
    (limit = activityLimit) => {
      const params = new URLSearchParams({
        action: "recent-activity",
        shop: shopDomain,
        limit: limit.toString(),
      });
      return `/api/events?${params.toString()}`;
    },
    [shopDomain, activityLimit],
  );

  const buildStatsUrl = useCallback(() => {
    const params = new URLSearchParams({
      action: "stats-summary",
      shop: shopDomain,
    });
    return `/api/events?${params.toString()}`;
  }, [shopDomain]);

  const fetchRecentActivity = useCallback(async () => {
    if (!shopDomain) return;

    try {
      const response = await fetch(buildActivityUrl(), {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Shop-Domain": shopDomain,
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      const previousActivityIds = recentActivity.map(
        (item) => item.id || item.timestamp,
      );
      const newActivities = data.recentActivity.filter(
        (item) => !previousActivityIds.includes(item.id || item.timestamp),
      );

      if (newActivities.length > 0 && onNewActivity) {
        newActivities.forEach((activity) => onNewActivity(activity));
      }

      setRecentActivity(data.recentActivity);
      setIsConnected(true);
      retryCountRef.current = 0;
    } catch (error) {
      console.error("❌ [RealTime] Erreur activité récente:", error);
      setIsConnected(false);
      retryCountRef.current += 1;
    }
  }, [shopDomain, buildActivityUrl, recentActivity, onNewActivity]);

  const fetchLiveStats = useCallback(async () => {
    if (!shopDomain) return;

    try {
      const response = await fetch(buildStatsUrl(), {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Shop-Domain": shopDomain,
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      const now = new Date();
      const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

      const eventsLastMinute = recentActivity.filter(
        (activity) => new Date(activity.timestamp) > oneMinuteAgo,
      ).length;

      const eventsLastHour = recentActivity.filter(
        (activity) => new Date(activity.timestamp) > oneHourAgo,
      ).length;

      const activeVisitors = new Set(
        recentActivity
          .filter((activity) => new Date(activity.timestamp) > oneHourAgo)
          .map((activity) => activity.visitorId),
      ).size;

      setLiveStats((prev) => ({
        ...prev,
        activeVisitors,
        eventsLastMinute,
        eventsLastHour,
        totalEvents: data.totalEvents,
        uniqueVisitors: data.uniqueVisitors,
      }));

      setLastUpdate(new Date().toISOString());
    } catch (error) {
      console.error("❌ [RealTime] Erreur stats live:", error);
    }
  }, [shopDomain, buildStatsUrl, recentActivity]);

  const updateRealTimeData = useCallback(async () => {
    if (!enabled || !shopDomain) return;

    await Promise.all([fetchRecentActivity(), fetchLiveStats()]);
  }, [enabled, shopDomain, fetchRecentActivity, fetchLiveStats]);

  const startRealTimeUpdates = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    updateRealTimeData();

    intervalRef.current = setInterval(() => {
      if (retryCountRef.current < maxRetries) {
        updateRealTimeData();
      } else {
        console.warn("🔄 [RealTime] Arrêt après trop d'erreurs");
        stopRealTimeUpdates();
      }
    }, refreshInterval);
  }, [updateRealTimeData, refreshInterval, maxRetries]);

  const stopRealTimeUpdates = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsConnected(false);
  }, []);

  const forceUpdate = useCallback(() => {
    retryCountRef.current = 0;
    updateRealTimeData();
  }, [updateRealTimeData]);

  const getEventsByTypeLastHour = useCallback(() => {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentEvents = recentActivity.filter(
      (activity) => new Date(activity.timestamp) > oneHourAgo,
    );

    const eventCounts = recentEvents.reduce((acc, event) => {
      acc[event.eventType] = (acc[event.eventType] || 0) + 1;
      return acc;
    }, {});

    return Object.entries(eventCounts)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count);
  }, [recentActivity]);

  useEffect(() => {
    if (enabled && shopDomain) {
      startRealTimeUpdates();
    } else {
      stopRealTimeUpdates();
    }

    return () => {
      stopRealTimeUpdates();
    };
  }, [enabled, shopDomain, startRealTimeUpdates, stopRealTimeUpdates]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return {
    recentActivity,
    liveStats,
    lastUpdate,

    isConnected,
    isRetrying: retryCountRef.current > 0 && retryCountRef.current < maxRetries,
    hasError: retryCountRef.current >= maxRetries,

    // Actions
    forceUpdate,
    startRealTimeUpdates,
    stopRealTimeUpdates,

    // Utilitaires
    getEventsByTypeLastHour,
    isActive: enabled && isConnected,
    nextUpdateIn: refreshInterval, 
  };
};
