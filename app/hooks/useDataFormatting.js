// app/hooks/useDataFormatting.js
import { useMemo, useCallback } from "react";

/**
 * Hook pour le formatage et la transformation des données
 * Centralise toute la logique de formatage pour le dashboard
 */
export const useDataFormatting = (locale = "fr-FR", currency = "EUR") => {
  // Formatters pour les nombres
  const formatters = useMemo(
    () => ({
      number: new Intl.NumberFormat(locale),
      percentage: new Intl.NumberFormat(locale, {
        style: "percent",
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
      currency: new Intl.NumberFormat(locale, {
        style: "currency",
        currency: currency,
      }),
      compact: new Intl.NumberFormat(locale, {
        notation: "compact",
        compactDisplay: "short",
      }),
    }),
    [locale, currency],
  );

  // Formatter pour les dates
  const formatDate = useCallback(
    (date, options = {}) => {
      if (!date) return "";

      const dateObj = typeof date === "string" ? new Date(date) : date;

      const defaultOptions = {
        year: "numeric",
        month: "short",
        day: "numeric",
        ...options,
      };

      return dateObj.toLocaleDateString(locale, defaultOptions);
    },
    [locale],
  );

  // Formatter pour les heures
  const formatTime = useCallback(
    (date, includeSeconds = false) => {
      if (!date) return "";

      const dateObj = typeof date === "string" ? new Date(date) : date;

      return dateObj.toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
        ...(includeSeconds && { second: "2-digit" }),
      });
    },
    [locale],
  );

  // Formatter pour date + heure
  const formatDateTime = useCallback(
    (date) => {
      if (!date) return "";
      return `${formatDate(date)} à ${formatTime(date)}`;
    },
    [formatDate, formatTime],
  );

  // Formatter pour les durées relatives (ex: "Il y a 5 minutes")
  const formatRelativeTime = useCallback(
    (date) => {
      if (!date) return "";

      const now = new Date();
      const past = typeof date === "string" ? new Date(date) : date;
      const diffInSeconds = Math.floor((now - past) / 1000);

      if (diffInSeconds < 60) return "À l'instant";
      if (diffInSeconds < 3600)
        return `Il y a ${Math.floor(diffInSeconds / 60)} min`;
      if (diffInSeconds < 86400)
        return `Il y a ${Math.floor(diffInSeconds / 3600)} h`;
      if (diffInSeconds < 2592000)
        return `Il y a ${Math.floor(diffInSeconds / 86400)} j`;

      return formatDate(date);
    },
    [formatDate],
  );

  // Formater les nombres avec des unités appropriées
  const formatNumber = useCallback(
    (value, type = "default") => {
      if (value == null || value === "") return "0";

      const numValue = typeof value === "string" ? parseFloat(value) : value;
      if (isNaN(numValue)) return "0";

      switch (type) {
        case "percentage":
          return formatters.percentage.format(numValue / 100);
        case "currency":
          return formatters.currency.format(numValue);
        case "compact":
          return formatters.compact.format(numValue);
        default:
          return formatters.number.format(numValue);
      }
    },
    [formatters],
  );

  // Formater les données des KPIs
  const formatKPIValue = useCallback(
    (value, type, previousValue = null) => {
      const formatted = formatNumber(value, type);
      let trend = null;

      if (previousValue != null && previousValue !== 0) {
        const change = ((value - previousValue) / previousValue) * 100;
        trend = {
          direction: change > 0 ? "up" : change < 0 ? "down" : "neutral",
          percentage: Math.abs(change),
          formatted: formatNumber(Math.abs(change), "percentage"),
        };
      }

      return { formatted, trend };
    },
    [formatNumber],
  );

  // Formater les données pour les graphiques
  const formatChartData = useCallback(
    (data, chartType) => {
      if (!data || !Array.isArray(data)) return [];

      switch (chartType) {
        case "timeline":
          return data.map((item) => ({
            ...item,
            date: formatDate(item.date, { month: "short", day: "numeric" }),
            formattedValue: formatNumber(item.value),
          }));

        case "pie":
          return data.map((item) => ({
            ...item,
            percentage:
              (item.value / data.reduce((sum, d) => sum + d.value, 0)) * 100,
            formattedValue: formatNumber(item.value),
            formattedPercentage: formatNumber(
              (item.value / data.reduce((sum, d) => sum + d.value, 0)) * 100,
              "percentage",
            ),
          }));

        case "bar":
          const maxValue = Math.max(...data.map((d) => d.value));
          return data.map((item) => ({
            ...item,
            formattedValue: formatNumber(item.value),
            percentage: (item.value / maxValue) * 100,
          }));

        default:
          return data.map((item) => ({
            ...item,
            formattedValue: formatNumber(item.value),
          }));
      }
    },
    [formatDate, formatNumber],
  );

  // Formater l'activité récente
  const formatRecentActivity = useCallback(
    (activities) => {
      if (!activities || !Array.isArray(activities)) return [];

      return activities.map((activity) => ({
        ...activity,
        formattedTime: formatRelativeTime(activity.timestamp),
        formattedDate: formatDateTime(activity.timestamp),
        eventLabel: getEventTypeLabel(activity.eventType),
        productTitle: activity.productTitle || "Produit inconnu",
      }));
    },
    [formatRelativeTime, formatDateTime],
  );

  // Obtenir le label d'un type d'événement
  const getEventTypeLabel = useCallback((eventType) => {
    const labels = {
      page_view: "Vue de page",
      product_view: "Vue produit",
      add_to_cart: "Ajout panier",
      purchase: "Achat",
      search: "Recherche",
      category_view: "Vue catégorie",
    };
    return labels[eventType] || eventType;
  }, []);

  // Obtenir la couleur d'un type d'événement
  const getEventTypeColor = useCallback((eventType) => {
    const colors = {
      page_view: "#3b82f6",
      product_view: "#10b981",
      add_to_cart: "#f59e0b",
      purchase: "#ef4444",
      search: "#8b5cf6",
      category_view: "#06b6d4",
    };
    return colors[eventType] || "#6b7280";
  }, []);

  // Formater les données des produits populaires
  const formatTopProducts = useCallback(
    (products) => {
      if (!products || !Array.isArray(products)) return [];

      const totalViews = products.reduce(
        (sum, product) => sum + (product.views || 0),
        0,
      );

      return products.map((product, index) => ({
        ...product,
        rank: index + 1,
        formattedViews: formatNumber(product.views || 0),
        viewsPercentage:
          totalViews > 0 ? ((product.views || 0) / totalViews) * 100 : 0,
        formattedViewsPercentage: formatNumber(
          totalViews > 0 ? ((product.views || 0) / totalViews) * 100 : 0,
          "percentage",
        ),
      }));
    },
    [formatNumber],
  );

  // Calculer et formater les statistiques de conversion
  const formatConversionStats = useCallback(
    (data) => {
      if (!data) return null;

      const {
        totalEvents = 0,
        pageViews = 0,
        productViews = 0,
        addToCarts = 0,
        purchases = 0,
      } = data;

      return {
        // Taux de conversion produit (vues produit -> ajouts panier)
        productToCart: {
          rate: productViews > 0 ? (addToCarts / productViews) * 100 : 0,
          formatted: formatNumber(
            productViews > 0 ? (addToCarts / productViews) * 100 : 0,
            "percentage",
          ),
        },

        // Taux de conversion panier (ajouts panier -> achats)
        cartToPurchase: {
          rate: addToCarts > 0 ? (purchases / addToCarts) * 100 : 0,
          formatted: formatNumber(
            addToCarts > 0 ? (purchases / addToCarts) * 100 : 0,
            "percentage",
          ),
        },

        // Taux de conversion global (vues produit -> achats)
        overall: {
          rate: productViews > 0 ? (purchases / productViews) * 100 : 0,
          formatted: formatNumber(
            productViews > 0 ? (purchases / productViews) * 100 : 0,
            "percentage",
          ),
        },
      };
    },
    [formatNumber],
  );

  // Formater les données pour l'export CSV
  const formatForExport = useCallback((data, type = "csv") => {
    if (!data || !Array.isArray(data)) return "";

    if (type === "csv") {
      if (data.length === 0) return "";

      const headers = Object.keys(data[0]);
      const csvHeaders = headers.join(",");

      const csvRows = data.map((row) =>
        headers
          .map((header) => {
            const value = row[header];
            if (typeof value === "string" && value.includes(",")) {
              return `"${value}"`;
            }
            return value;
          })
          .join(","),
      );

      return [csvHeaders, ...csvRows].join("\n");
    }

    return JSON.stringify(data, null, 2);
  }, []);

  // Grouper les données par période
  const groupByPeriod = useCallback(
    (data, period = "day") => {
      if (!data || !Array.isArray(data)) return [];

      const grouped = data.reduce((acc, item) => {
        const date = new Date(item.timestamp);
        let key;

        switch (period) {
          case "hour":
            key = `${formatDate(date)}-${date.getHours()}h`;
            break;
          case "day":
            key = formatDate(date);
            break;
          case "week":
            const weekStart = new Date(date);
            weekStart.setDate(date.getDate() - date.getDay());
            key = `Semaine du ${formatDate(weekStart)}`;
            break;
          case "month":
            key = date.toLocaleDateString(locale, {
              year: "numeric",
              month: "long",
            });
            break;
          default:
            key = formatDate(date);
        }

        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(item);

        return acc;
      }, {});

      return Object.entries(grouped).map(([period, items]) => ({
        period,
        count: items.length,
        items,
      }));
    },
    [formatDate, locale],
  );

  // Calculer les métriques de performance
  const calculatePerformanceMetrics = useCallback(
    (data, previousData = null) => {
      if (!data) return null;

      const metrics = {
        growth: null,
        velocity: null,
        efficiency: null,
      };

      if (previousData) {
        // Calcul de la croissance
        const currentTotal = data.totalEvents || 0;
        const previousTotal = previousData.totalEvents || 0;

        if (previousTotal > 0) {
          metrics.growth = {
            rate: ((currentTotal - previousTotal) / previousTotal) * 100,
            formatted: formatNumber(
              ((currentTotal - previousTotal) / previousTotal) * 100,
              "percentage",
            ),
            direction:
              currentTotal > previousTotal
                ? "up"
                : currentTotal < previousTotal
                  ? "down"
                  : "neutral",
          };
        }
      }

      return metrics;
    },
    [formatNumber],
  );

  return {
    // Formatters de base
    formatNumber,
    formatDate,
    formatTime,
    formatDateTime,
    formatRelativeTime,

    // Formatters spécialisés
    formatKPIValue,
    formatChartData,
    formatRecentActivity,
    formatTopProducts,
    formatConversionStats,

    // Utilitaires
    getEventTypeLabel,
    getEventTypeColor,
    groupByPeriod,
    calculatePerformanceMetrics,

    // Export
    formatForExport,

    // Constantes utiles
    eventTypeLabels: {
      page_view: "Vue de page",
      product_view: "Vue produit",
      add_to_cart: "Ajout panier",
      purchase: "Achat",
      search: "Recherche",
      category_view: "Vue catégorie",
    },

    eventTypeColors: {
      page_view: "#3b82f6",
      product_view: "#10b981",
      add_to_cart: "#f59e0b",
      purchase: "#ef4444",
      search: "#8b5cf6",
      category_view: "#06b6d4",
    },
  };
};
