// app/hooks/useDashboardFilters.js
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
      preset: "last7days", // 'today', 'yesterday', 'last7days', 'last30days', 'last90days', 'custom'
    },
    eventTypes: [], // ['page_view', 'product_view', 'add_to_cart', 'purchase']
    productIds: [],
    customDateRange: {
      start: null,
      end: null,
    },
    ...initialFilters,
  });

  // Presets de dates prédéfinis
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

  // Types d'événements disponibles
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

  // Calculer la plage de dates actuelle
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

  // Mettre à jour le preset de date
  const setDatePreset = useCallback((preset) => {
    setFilters((prev) => ({
      ...prev,
      dateRange: {
        ...prev.dateRange,
        preset,
      },
    }));
  }, []);

  // Définir une plage de dates personnalisée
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

  // Basculer un type d'événement
  const toggleEventType = useCallback((eventType) => {
    setFilters((prev) => ({
      ...prev,
      eventTypes: prev.eventTypes.includes(eventType)
        ? prev.eventTypes.filter((type) => type !== eventType)
        : [...prev.eventTypes, eventType],
    }));
  }, []);

  // Définir tous les types d'événements
  const setEventTypes = useCallback((eventTypes) => {
    setFilters((prev) => ({
      ...prev,
      eventTypes: Array.isArray(eventTypes) ? eventTypes : [],
    }));
  }, []);

  // Ajouter/retirer un produit des filtres
  const toggleProductId = useCallback((productId) => {
    setFilters((prev) => ({
      ...prev,
      productIds: prev.productIds.includes(productId)
        ? prev.productIds.filter((id) => id !== productId)
        : [...prev.productIds, productId],
    }));
  }, []);

  // Définir les IDs de produits
  const setProductIds = useCallback((productIds) => {
    setFilters((prev) => ({
      ...prev,
      productIds: Array.isArray(productIds) ? productIds : [],
    }));
  }, []);

  // Réinitialiser tous les filtres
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

  // Vérifier si des filtres sont appliqués
  const hasActiveFilters = useMemo(() => {
    return (
      filters.eventTypes.length > 0 ||
      filters.productIds.length > 0 ||
      filters.dateRange.preset !== "last7days"
    );
  }, [filters]);

  // Formater les filtres pour l'API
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

  // Obtenir le label de la période sélectionnée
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
    // État des filtres
    filters,
    currentDateRange,
    hasActiveFilters,

    // Données de référence
    datePresets,
    availableEventTypes,

    // Actions pour les dates
    setDatePreset,
    setCustomDateRange,
    getDateRangeLabel,

    // Actions pour les événements
    toggleEventType,
    setEventTypes,

    // Actions pour les produits
    toggleProductId,
    setProductIds,

    // Actions générales
    resetFilters,
    getApiFilters,

    // Utilitaires
    isCustomDateRange: filters.dateRange.preset === "custom",
    selectedEventTypesCount: filters.eventTypes.length,
    selectedProductsCount: filters.productIds.length,
  };
};
