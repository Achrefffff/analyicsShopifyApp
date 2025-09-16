// app/services/eventStorage.js

// Singleton pour partager les données entre les requêtes
let globalStorage = null;

export class EventStorage {
  constructor() {
    if (globalStorage) {
      return globalStorage;
    }
    
    // Stockage en mémoire pour l'exemple
    this.events = [];
    this.productViews = {};
    this.collectionViews = {};
    this.cartViews = {};
    this.checkoutSessions = {};
    
    globalStorage = this;
    return this;
  }

  // === MÉTHODES DE BASE POUR LES ÉVÉNEMENTS ===

  async saveEvent(eventData) {
    const id = this.events.length + 1;
    const savedEvent = { ...eventData, id };
    this.events.push(savedEvent);
    return savedEvent;
  }

  async incrementProductViews(productId, shopDomain) {
    this.productViews[productId] = (this.productViews[productId] || 0) + 1;
    console.log(
      `[EventStorage] Produit ${productId} vu pour shop ${shopDomain}. Total vues: ${this.productViews[productId]}`,
    );
  }

  async incrementCollectionViews(collectionId, shopDomain) {
    this.collectionViews[collectionId] =
      (this.collectionViews[collectionId] || 0) + 1;
    console.log(
      `[EventStorage] Collection ${collectionId} vue pour shop ${shopDomain}. Total vues: ${this.collectionViews[collectionId]}`,
    );
  }

  async incrementCartViews(cartId, shopDomain) {
    this.cartViews[cartId] = (this.cartViews[cartId] || 0) + 1;
    console.log(
      `[EventStorage] Panier ${cartId} consulté pour shop ${shopDomain}. Total vues: ${this.cartViews[cartId]}`,
    );
  }

  async markCartAbandoned(cartId, shopDomain) {
    console.log(
      `[EventStorage] Panier abandonné ${cartId} pour shop ${shopDomain}`,
    );
  }

  async createCheckoutSession(session) {
    this.checkoutSessions[session.checkoutId] = session;
    console.log(`[EventStorage] Checkout session créée :`, session);
  }

  async completeCheckoutSession(orderId, totalPrice) {
    const session = Object.values(this.checkoutSessions).find(
      (s) => s.checkoutId === orderId,
    );
    if (session) session.completed = true;
    console.log(
      `[EventStorage] Checkout complété : ${orderId}, montant: ${totalPrice}`,
    );
  }

  // === MÉTHODES POUR LE DASHBOARD / ANALYSES ===

  async getGlobalStats(shopDomain, dateRange = null) {
    // Utiliser tous les événements pour le moment
    const allEvents = this.events;
    const filteredEvents = this.filterEventsByDateRange(allEvents, dateRange);

    const uniqueVisitors = this.getUniqueVisitorCountFromEvents(filteredEvents);
    console.log(`[EventStorage] Total événements: ${allEvents.length}, Filtrés: ${filteredEvents.length}`);
    console.log(`[EventStorage] Visiteurs uniques: ${uniqueVisitors}`);
    console.log(`[EventStorage] Premier événement:`, filteredEvents[0]);

    return {
      totalEvents: filteredEvents.length,
      uniqueVisitors: uniqueVisitors,
      eventsByType: this.groupEventsByType(filteredEvents),
      topProducts: await this.getTopProductsByViews(shopDomain, 5),
      conversionMetrics: this.getConversionMetrics(filteredEvents),
      recentActivity: this.getRecentActivity(filteredEvents, 10),
      timeSeriesData: this.getTimeSeriesData(filteredEvents),
    };
  }

  getEventsByShop(shopDomain) {
    return this.events.filter(
      (event) =>
        event.shopDomain === shopDomain ||
        event.shopDomain === `${shopDomain}.myshopify.com` ||
        shopDomain.includes(event.shopDomain) ||
        event.shopDomain?.includes(shopDomain)
    );
  }

  filterEventsByDateRange(events, dateRange) {
    if (!dateRange || (!dateRange.start && !dateRange.end)) return events;

    return events.filter((event) => {
      const eventDate = new Date(event.timestamp || event.serverTimestamp);
      const start = dateRange.start ? new Date(dateRange.start) : null;
      const end = dateRange.end ? new Date(dateRange.end) : null;

      if (start && eventDate < start) return false;
      if (end && eventDate > end) return false;
      return true;
    });
  }

  // === MÉTHODE SYNCHRONE INTERNE POUR VISITEURS UNIQUES ===
  getUniqueVisitorCountFromEvents(events) {
    const uniqueVisitors = new Set();
    events.forEach((event) => {
      if (event.visitorId) uniqueVisitors.add(event.visitorId);
    });
    return uniqueVisitors.size;
  }

  // Méthode publique pour le dashboard
  async getUniqueVisitorCount(shopDomain, dateRange = null) {
    const shopEvents = this.getEventsByShop(shopDomain);
    const filteredEvents = this.filterEventsByDateRange(shopEvents, dateRange);
    return this.getUniqueVisitorCountFromEvents(filteredEvents);
  }

  groupEventsByType(events) {
    const eventsByType = {};
    events.forEach((event) => {
      eventsByType[event.eventType] = (eventsByType[event.eventType] || 0) + 1;
    });
    return eventsByType;
  }

  async getTopProductsByViews(shopDomain, limit = 10) {
    // Utiliser tous les événements pour cohérence avec getGlobalStats
    const allEvents = this.events;
    const productViews = {};
    const productDetails = {};

    allEvents
      .filter(
        (event) => event.eventType === "product_viewed" && event.product?.id,
      )
      .forEach((event) => {
        const productId = event.product.id;
        productViews[productId] = (productViews[productId] || 0) + 1;

        if (!productDetails[productId] && event.product) {
          productDetails[productId] = {
            id: productId,
            title: event.product.title || "Produit sans titre",
            handle: event.product.handle || "",
            vendor: event.product.vendor || "",
            price: event.product.price || 0,
          };
        }
      });

    return Object.entries(productViews)
      .sort(([, a], [, b]) => b - a)
      .slice(0, limit)
      .map(([productId, views]) => ({
        ...productDetails[productId],
        views,
      }));
  }

  getConversionMetrics(events) {
    const productViews = events.filter(
      (e) => e.eventType === "product_viewed",
    ).length;
    const checkoutsStarted = events.filter(
      (e) => e.eventType === "checkout_started",
    ).length;
    const checkoutsCompleted = events.filter(
      (e) => e.eventType === "checkout_completed",
    ).length;
    const cartViews = events.filter(
      (e) => e.eventType === "cart_viewed",
    ).length;

    return {
      productToCheckout:
        productViews > 0
          ? ((checkoutsStarted / productViews) * 100).toFixed(2)
          : "0.00",
      checkoutToOrder:
        checkoutsStarted > 0
          ? ((checkoutsCompleted / checkoutsStarted) * 100).toFixed(2)
          : "0.00",
      overallConversion:
        productViews > 0
          ? ((checkoutsCompleted / productViews) * 100).toFixed(2)
          : "0.00",
      cartAbandonment:
        cartViews > 0
          ? (((cartViews - checkoutsStarted) / cartViews) * 100).toFixed(2)
          : "0.00",
    };
  }

  getRecentActivity(events, limit = 10) {
    return events
      .sort(
        (a, b) =>
          new Date(b.timestamp || b.serverTimestamp) -
          new Date(a.timestamp || a.serverTimestamp),
      )
      .slice(0, limit)
      .map((event) => ({
        id: event.id,
        eventType: event.eventType,
        visitorId: event.visitorId,
        timestamp: event.timestamp || event.serverTimestamp,
        details: this.formatEventDetails(event),
      }));
  }

  formatEventDetails(event) {
    switch (event.eventType) {
      case "product_viewed":
        return {
          type: "Produit vu",
          title: event.product?.title || "Produit inconnu",
          icon: "👁️",
        };
      case "checkout_started":
        return {
          type: "Checkout commencé",
          title: `${event.checkout?.itemCount || 0} articles`,
          icon: "🛒",
        };
      case "checkout_completed":
        return {
          type: "Commande finalisée",
          title: `${event.order?.totalPrice || "0"}€`,
          icon: "✅",
        };
      case "collection_viewed":
        return {
          type: "Collection vue",
          title: event.collection?.title || "Collection inconnue",
          icon: "📂",
        };
      default:
        return { type: event.eventType, title: "Événement", icon: "📊" };
    }
  }

  getTimeSeriesData(events, interval = "hour") {
    const timeGroups = {};

    events.forEach((event) => {
      const date = new Date(event.timestamp || event.serverTimestamp);
      let timeKey;

      switch (interval) {
        case "hour":
          timeKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:00`;
          break;
        case "day":
          timeKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
          break;
        case "week":
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          timeKey = `${weekStart.getFullYear()}-W${Math.ceil(weekStart.getDate() / 7)}`;
          break;
        default:
          timeKey = date.toISOString().split("T")[0];
      }

      if (!timeGroups[timeKey]) {
        timeGroups[timeKey] = {
          timestamp: timeKey,
          total: 0,
          product_viewed: 0,
          checkout_started: 0,
          checkout_completed: 0,
        };
      }

      timeGroups[timeKey].total += 1;
      timeGroups[timeKey][event.eventType] =
        (timeGroups[timeKey][event.eventType] || 0) + 1;
    });

    return Object.values(timeGroups).sort(
      (a, b) => new Date(a.timestamp) - new Date(b.timestamp),
    );
  }

  async getEventCountByType(shopDomain, dateRange = null) {
    const shopEvents = this.getEventsByShop(shopDomain);
    const filteredEvents = this.filterEventsByDateRange(shopEvents, dateRange);
    return this.groupEventsByType(filteredEvents);
  }


}
