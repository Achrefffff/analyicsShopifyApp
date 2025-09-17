import { useState, useCallback, useMemo } from "react";

/**
 * Hook pour gérer les filtres du dashboard
 * Gère les dates, les types d'événements, et autres filtres
 */
export const useDashboardFilters = (initialFilters = {}) => {
  const [filters, setFilters] = useState({
    dateRange: {
      start: null,
      end: null,
      preset: "last7days", 
    },
    eventTypes: [],  
    productIds: [],
    customDateRange: {
      start: null,
      end: null,
    },
    ...initialFilters,
  });

  const datePresets = useMemo(
    () => ({
      today: {
        label: "Aujourd'hui",
        start: new Date().toISOString().split("T")[0],
        end: new Date().toISOString().split("T")[0],
      },
      yesterday: {
        label: "Hier",
        start: new Date(Date.now() - 86400000).toISOString().split("T")[0],
        end: new Date(Date.now() - 86400000).toISOString().split("T")[0],
      },
      last7days: {
        label: "7 derniers jours",
        start: new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0],
        end: new Date().toISOString().split("T")[0],
      },
      last30days: {
        label: "30 derniers jours",
        start: new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0],
        end: new Date().toISOString().split("T")[0],
      },
      last90days: {
        label: "90 derniers jours",
        start: new Date(Date.now() - 90 * 86400000).toISOString().split("T")[0],
        end: new Date().toISOString().split("T")[0],
      },
    }),
    [],
  );

  const availableEventTypes = useMemo(
    () => [
      { value: "page_view", label: "Vues de page", color: "#3b82f6" },
      { value: "product_view", label: "Vues produit", color: "#10b981" },
      { value: "add_to_cart", label: "Ajouts panier", color: "#f59e0b" },
      { value: "purchase", label: "Achats", color: "#ef4444" },
      { value: "search", label: "Recherches", color: "#8b5cf6" },
      { value: "category_view", label: "Vues catégorie", color: "#06b6d4" },
    ],
    [],
  );

  const currentDateRange = useMemo(() => {
    if (filters.dateRange.preset === "custom") {
      return {
        start: filters.customDateRange.start,
        end: filters.customDateRange.end,
      };
    }

    const preset = datePresets[filters.dateRange.preset];
    return preset ? { start: preset.start, end: preset.end } : null;
  }, [filters.dateRange.preset, filters.customDateRange, datePresets]);

  const setDatePreset = useCallback((preset) => {
    setFilters((prev) => ({
      ...prev,
      dateRange: {
        ...prev.dateRange,
        preset,
      },
    }));
  }, []);

  const setCustomDateRange = useCallback((start, end) => {
    setFilters((prev) => ({
      ...prev,
      dateRange: {
        ...prev.dateRange,
        preset: "custom",
      },
      customDateRange: {
        start,
        end,
      },
    }));
  }, []);

  const toggleEventType = useCallback((eventType) => {
    setFilters((prev) => ({
      ...prev,
      eventTypes: prev.eventTypes.includes(eventType)
        ? prev.eventTypes.filter((type) => type !== eventType)
        : [...prev.eventTypes, eventType],
    }));
  }, []);

  const setEventTypes = useCallback((eventTypes) => {
    setFilters((prev) => ({
      ...prev,
      eventTypes: Array.isArray(eventTypes) ? eventTypes : [],
    }));
  }, []);

  const toggleProductId = useCallback((productId) => {
    setFilters((prev) => ({
      ...prev,
      productIds: prev.productIds.includes(productId)
        ? prev.productIds.filter((id) => id !== productId)
        : [...prev.productIds, productId],
    }));
  }, []);

  const setProductIds = useCallback((productIds) => {
    setFilters((prev) => ({
      ...prev,
      productIds: Array.isArray(productIds) ? productIds : [],
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({
      dateRange: {
        start: null,
        end: null,
        preset: "last7days",
      },
      eventTypes: [],
      productIds: [],
      customDateRange: {
        start: null,
        end: null,
      },
    });
  }, []);

  const hasActiveFilters = useMemo(() => {
    return (
      filters.eventTypes.length > 0 ||
      filters.productIds.length > 0 ||
      filters.dateRange.preset !== "last7days"
    );
  }, [filters]);

  const getApiFilters = useCallback(() => {
    const apiFilters = {};

    if (currentDateRange?.start) {
      apiFilters.startDate = currentDateRange.start;
    }
    if (currentDateRange?.end) {
      apiFilters.endDate = currentDateRange.end;
    }

    if (filters.eventTypes.length > 0) {
      apiFilters.eventTypes = filters.eventTypes;
    }

    if (filters.productIds.length > 0) {
      apiFilters.productIds = filters.productIds;
    }

    return apiFilters;
  }, [currentDateRange, filters.eventTypes, filters.productIds]);

  const getDateRangeLabel = useCallback(() => {
    if (filters.dateRange.preset === "custom") {
      if (!filters.customDateRange.start || !filters.customDateRange.end) {
        return "Période personnalisée";
      }
      return `${filters.customDateRange.start} - ${filters.customDateRange.end}`;
    }

    return datePresets[filters.dateRange.preset]?.label || "7 derniers jours";
  }, [filters.dateRange.preset, filters.customDateRange, datePresets]);

  return {
    filters,
    currentDateRange,
    hasActiveFilters,

    datePresets,
    availableEventTypes,

    setDatePreset,
    setCustomDateRange,
    getDateRangeLabel,

    toggleEventType,
    setEventTypes,

    toggleProductId,
    setProductIds,

    resetFilters,
    getApiFilters,

    isCustomDateRange: filters.dateRange.preset === "custom",
    selectedEventTypesCount: filters.eventTypes.length,
    selectedProductsCount: filters.productIds.length,
  };
};
