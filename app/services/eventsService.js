import { EventStorage } from "./eventStorage";
import { EventAnalyzer } from "./eventAnalyzer";

export class EventsService {
  constructor() {
    this.storage = new EventStorage();
    this.analyzer = new EventAnalyzer();
  }

  /**
   * treat un événement  depuis le Web Pixel
   */
  async processEvent(eventData, shopDomain) {
    try {
      const enrichedEvent = this.enrichEventData(eventData, shopDomain);

      this.validateEvent(enrichedEvent);

      const savedEvent = await this.storage.saveEvent(enrichedEvent);

      await this.analyzer.analyzeEvent(enrichedEvent);

      await this.processEventByType(enrichedEvent);

      console.log(
        `✅ [EventsService] Événement traité: ${enrichedEvent.eventType}`,
        {
          id: savedEvent.id,
          visitorId: enrichedEvent.visitorId,
        },
      );

      return {
        eventId: savedEvent.id,
        processed: true,
        analysis: await this.analyzer.getEventInsights(enrichedEvent.eventType),
      };
    } catch (error) {
      console.error("❌ [EventsService] Erreur de traitement:", error);
      throw error;
    }
  }

  /**
   * Enrichit les données d'événement avec des métadonnées serveur
   */
  enrichEventData(eventData, shopDomain) {
    return {
      ...eventData,
      serverTimestamp: new Date().toISOString(),
      shopDomain: shopDomain || eventData.shopDomain,
      processed: true,
      source: "web-pixel",
    };
  }

  /**
   * Valide la structure d'un événement
   */
  validateEvent(eventData) {
    const required = ["eventType", "visitorId", "timestamp"];

    for (const field of required) {
      if (!eventData[field]) {
        throw new Error(`Champ requis manquant: ${field}`);
      }
    }

    const validEventTypes = [
      "product_viewed",
      "checkout_started",
      "checkout_completed",
      "collection_viewed",
      "cart_viewed",
      "cart_abandoned",
      "nudge_shown",
      "nudge_dismissed",
      "nudge_converted",
    ];

    if (!validEventTypes.includes(eventData.eventType)) {
      throw new Error(`Type d'événement non supporté: ${eventData.eventType}`);
    }

    return true;
  }

  /**
   * Traitement spécifique par type d'événement
   */
  async processEventByType(eventData) {
    switch (eventData.eventType) {
      case "product_viewed":
        await this.processProductViewed(eventData);
        break;

      case "checkout_started":
        await this.processCheckoutStarted(eventData);
        break;

      case "checkout_completed":
        await this.processCheckoutCompleted(eventData);
        break;

      case "collection_viewed":
        await this.processCollectionViewed(eventData);
        break;

      case "cart_viewed":
        await this.processCartViewed(eventData);
        break;

      case "cart_abandoned":
        await this.processCartAbandoned(eventData);
        break;

      case "nudge_shown":
        await this.processNudgeShown(eventData);
        break;

      case "nudge_dismissed":
        await this.processNudgeDismissed(eventData);
        break;

      case "nudge_converted":
        await this.processNudgeConverted(eventData);
        break;
    }
  }

  /**
   * Traite les vues de produit
   */
  async processProductViewed(eventData) {
    if (eventData.product?.id) {
      await this.storage.incrementProductViews(
        eventData.product.id,
        eventData.shopDomain,
      );

      await this.analyzer.trackProductTrend(eventData.product);

      console.log(`📦 [EventsService] Produit vu: ${eventData.product.title}`);
    }
  }

  /**
   * Treat  débuts de checkout
   */
  async processCheckoutStarted(eventData) {
    if (eventData.checkout?.id) {
      await this.storage.createCheckoutSession({
        checkoutId: eventData.checkout.id,
        visitorId: eventData.visitorId,
        totalPrice: eventData.checkout.totalPrice,
        itemCount: eventData.checkout.lineItemsCount,
        startedAt: eventData.timestamp,
        shopDomain: eventData.shopDomain,
      });

      console.log(
        `🛒 [EventsService] Checkout commencé: ${eventData.checkout.id}`,
      );
    }
  }

  /**
   * Traite les checkouts complétés
   */
  async processCheckoutCompleted(eventData) {
    if (eventData.order?.id) {
      await this.storage.completeCheckoutSession(
        eventData.order.id,
        eventData.order.totalPrice,
      );

      await this.analyzer.trackConversion(eventData.order);

      console.log(
        `✅ [EventsService] Checkout complété: ${eventData.order.id}`,
      );
    }
  }

  /**
   * Traite les vues de collections
   */
  async processCollectionViewed(eventData) {
    if (eventData.collection?.id) {
      await this.storage.incrementCollectionViews(
        eventData.collection.id,
        eventData.shopDomain,
      );

      await this.analyzer.trackCollectionTrend(eventData.collection);

      console.log(
        `🗂️ [EventsService] Collection vue: ${eventData.collection.title}`,
      );
    }
  }

  /**
   * Traite les vues de panier
   */
  async processCartViewed(eventData) {
    if (eventData.cart?.id) {
      await this.storage.incrementCartViews(
        eventData.cart.id,
        eventData.shopDomain,
      );
      console.log(`🛏️ [EventsService] Panier consulté: ${eventData.cart.id}`);
    }
  }

  /**
   * Traite les paniers abandonnés
   */
  async processCartAbandoned(eventData) {
    if (eventData.cart?.id) {
      await this.storage.markCartAbandoned(
        eventData.cart.id,
        eventData.shopDomain,
      );

      await this.analyzer.trackAbandonedCart(eventData.cart);

      console.log(`⚠️ [EventsService] Panier abandonné: ${eventData.cart.id}`);

      
    }
  }

  
  async notifyAbandonedCart(eventData) {
    try {
      console.log(
        `🔔 [EventsService] Notification pour panier abandonné envoyée pour cartId: ${eventData.cart.id}`,
      );
    } catch (error) {
      console.error(
        `❌ [EventsService] Échec notification panier abandonné: ${error}`,
      );
    }
  }

  /**
   * affichagenudge
   */
  async processNudgeShown(eventData) {
    console.log(`📢 [EventsService] Nudge affiché pour visiteur: ${eventData.visitorId}`);
  }

  /**
   * Traite la fermeture 
   */
  async processNudgeDismissed(eventData) {
    console.log(`❌ [EventsService] Nudge fermé par visiteur: ${eventData.visitorId}`);
  }

  /**
   * Traite la conversion nudge (clic sur "Voir panier")
   */
  async processNudgeConverted(eventData) {
    console.log(`✅ [EventsService] Nudge converti par visiteur: ${eventData.visitorId}`);
  }


  /**
   * Récupère  vue d'ensemble  dashboard
   */
  async getDashboardOverview(shopDomain, options = {}) {
    try {
      const {
        dateRange = null,
        includeTimeSeries = true,
        includeTopProducts = true,
        includeRecentActivity = true,
      } = options;

      console.log(
        `📊 [EventsService] Génération dashboard overview pour: ${shopDomain}`,
      );

      const globalStats = await this.storage.getGlobalStats(
        shopDomain,
        dateRange,
      );

      const kpis = this.calculateKPIs(globalStats);

      const dashboardData = {
        overview: {
          totalEvents: globalStats.totalEvents,
          uniqueVisitors: globalStats.uniqueVisitors,
          conversionRate: globalStats.conversionMetrics.overallConversion,
          lastUpdated: new Date().toISOString(),
        },
        kpis,
        eventsByType: globalStats.eventsByType,
        conversionMetrics: globalStats.conversionMetrics,
        topProducts: includeTopProducts ? globalStats.topProducts : [],
        recentActivity: includeRecentActivity ? globalStats.recentActivity : [],
        timeSeries: includeTimeSeries ? globalStats.timeSeriesData : [],
        metadata: {
          shopDomain,
          dateRange,
          generatedAt: new Date().toISOString(),
        },
      };

      console.log(
        `✅ [EventsService] Dashboard généré avec ${globalStats.totalEvents} événements`,
      );

      return dashboardData;
    } catch (error) {
      console.error("❌ [EventsService] Erreur génération dashboard:", error);
      throw error;
    }
  }

  /**
   * Calcule  KPIs principaux
   */
  calculateKPIs(globalStats) {
    const { eventsByType, conversionMetrics, totalEvents, uniqueVisitors } =
      globalStats;

    return {
      totalEvents: {
        value: totalEvents,
        label: "Événements totaux",
        icon: "📊",
        trend: this.calculateTrend(totalEvents), 
      },
      uniqueVisitors: {
        value: uniqueVisitors,
        label: "Visiteurs uniques",
        icon: "👥",
        trend: this.calculateTrend(uniqueVisitors),
      },
      productViews: {
        value: eventsByType.product_viewed || 0,
        label: "Vues de produits",
        icon: "👁️",
        trend: this.calculateTrend(eventsByType.product_viewed || 0),
      },
      checkouts: {
        value: eventsByType.checkout_started || 0,
        label: "Checkouts démarrés",
        icon: "🛒",
        trend: this.calculateTrend(eventsByType.checkout_started || 0),
      },
      orders: {
        value: eventsByType.checkout_completed || 0,
        label: "Commandes finalisées",
        icon: "✅",
        trend: this.calculateTrend(eventsByType.checkout_completed || 0),
      },
      conversionRate: {
        value: `${conversionMetrics.overallConversion}%`,
        label: "Taux de conversion",
        icon: "📈",
        trend: this.calculateTrend(
          parseFloat(conversionMetrics.overallConversion),
        ),
      },
      nudgeShown: {
        value: eventsByType.nudge_shown || 0,
        label: "Nudges affichés",
        icon: "📢",
        trend: this.calculateTrend(eventsByType.nudge_shown || 0),
      },
      nudgeConverted: {
        value: eventsByType.nudge_converted || 0,
        label: "Nudges convertis",
        icon: "✅",
        trend: this.calculateTrend(eventsByType.nudge_converted || 0),
      },
    };
  }

  /**
   * Calcule la tendance (placeholder - à adapter selon vos besoins)
   */
  calculateTrend(currentValue) {
    const randomChange = (Math.random() - 0.5) * 20;
    return {
      percentage: randomChange.toFixed(1),
      direction: randomChange > 0 ? "up" : "down",
      isPositive: randomChange > 0,
    };
  }

  /**
   * Récupère les métriques KPI pour une période
   */
  async getKPIMetrics(shopDomain, dateRange = null) {
    const globalStats = await this.storage.getGlobalStats(
      shopDomain,
      dateRange,
    );
    return this.calculateKPIs(globalStats);
  }

  /**
   * Formate les statistiques pour l'affichage dans le dashboard
   */
  formatStatsForDashboard(rawStats) {
    return {
      summary: {
        totalEvents: rawStats.totalEvents,
        uniqueVisitors: rawStats.uniqueVisitors,
        topEventType: this.getMostFrequentEventType(rawStats.eventsByType),
        conversionRate: rawStats.conversionMetrics.overallConversion,
      },
      charts: {
        eventDistribution: Object.entries(rawStats.eventsByType).map(
          ([type, count]) => ({
            name: this.formatEventTypeName(type),
            value: count,
            color: this.getEventTypeColor(type),
          }),
        ),
        timeline: rawStats.timeSeriesData,
      },
      tables: {
        topProducts: rawStats.topProducts,
        recentActivity: rawStats.recentActivity,
      },
    };
  }

  /**
   * Récupère le type d'événement le plus fréquent
   */
  getMostFrequentEventType(eventsByType) {
    return Object.entries(eventsByType).reduce((a, b) =>
      eventsByType[a] > eventsByType[b] ? a : b,
    );
  }

  /**
   * Formate le nom du type d'événement pour l'affichage
   */
  formatEventTypeName(eventType) {
    const names = {
      product_viewed: "Vues de produits",
      checkout_started: "Checkouts démarrés",
      checkout_completed: "Commandes finalisées",
      collection_viewed: "Vues de collections",
      cart_viewed: "Vues de panier",
      cart_abandoned: "Paniers abandonnés",
    };
    return names[eventType] || eventType;
  }

  /**
   * Récupère la couleur associée à un type d'événement
   */
  getEventTypeColor(eventType) {
    const colors = {
      product_viewed: "#3B82F6", 
      checkout_started: "#F59E0B", 
      checkout_completed: "#10B981",
      collection_viewed: "#8B5CF6", 
      cart_viewed: "#F97316", 
      cart_abandoned: "#EF4444",
    };
    return colors[eventType] || "#6B7280"; 
  }

  /**
   *   données pour  graphique 
   */
  async getChartData(shopDomain, chartType, options = {}) {
    const globalStats = await this.storage.getGlobalStats(
      shopDomain,
      options.dateRange,
    );

    switch (chartType) {
      case "events-timeline":
        return globalStats.timeSeriesData;

      case "events-distribution":
        return Object.entries(globalStats.eventsByType).map(
          ([type, count]) => ({
            name: this.formatEventTypeName(type),
            value: count,
            color: this.getEventTypeColor(type),
          }),
        );

      case "top-products":
        return globalStats.topProducts;

      case "conversion-funnel":
        return this.buildConversionFunnel(globalStats.eventsByType);

      default:
        throw new Error(`Type de graphique non supporté: ${chartType}`);
    }
  }

  /**
   * Construit les données du funnel de conversion
   */
  buildConversionFunnel(eventsByType) {
    return [
      {
        name: "Vues de produits",
        value: eventsByType.product_viewed || 0,
        color: "#3B82F6",
      },
      {
        name: "Paniers consultés",
        value: eventsByType.cart_viewed || 0,
        color: "#F59E0B",
      },
      {
        name: "Checkouts démarrés",
        value: eventsByType.checkout_started || 0,
        color: "#F97316",
      },
      {
        name: "Commandes finalisées",
        value: eventsByType.checkout_completed || 0,
        color: "#10B981",
      },
    ];
  }

  
  /**
   * Analyse les paniers abandonnés avec logique métier
   */
  async getAbandonedCartsAnalysis(shopDomain, timeoutMinutes = 30) {
    const allEvents = this.storage.events;
    console.log(`🔍 [EventsService] Analyse paniers abandonnés - ${allEvents.length} événements totaux`);
    
    const now = new Date();
    const abandonedCarts = [];
    
    const cartViewedEvents = allEvents.filter(e => e.eventType === 'cart_viewed');
    console.log(`🛒 [EventsService] ${cartViewedEvents.length} événements cart_viewed trouvés`);
    
    cartViewedEvents.forEach(cartEvent => {
      const cartTimestamp = cartEvent.timestamp || cartEvent.serverTimestamp;
      const timeSinceCart = (now - new Date(cartTimestamp)) / (1000 * 60);
      
      const subsequentCheckout = allEvents.find(e => 
        e.visitorId === cartEvent.visitorId &&
        (e.eventType === 'checkout_started' || e.eventType === 'checkout_completed') &&
        new Date(e.timestamp || e.serverTimestamp) > new Date(cartTimestamp)
      );
      
      console.log(`🔍 Cart ${cartEvent.cart?.id} (${cartEvent.visitorId}):`);
      console.log(`  - Vu il y a: ${timeSinceCart.toFixed(1)} minutes`);
      console.log(`  - Checkout après: ${!!subsequentCheckout}`);
      
      if (!subsequentCheckout && timeSinceCart > timeoutMinutes) {
        const abandonedCart = {
          visitorId: cartEvent.visitorId,
          cartViewedAt: cartTimestamp,
          minutesAgo: Math.floor(timeSinceCart),
          cart: cartEvent.cart || { id: 'unknown', totalPrice: 0 },
          recoveryPriority: this.calculateRecoveryPriority(cartEvent, timeSinceCart)
        };
        abandonedCarts.push(abandonedCart);
        console.log(`🛒 Panier abandonné détecté:`, abandonedCart);
      } else if (subsequentCheckout) {
        console.log(`✅ Checkout fait après ce cart_viewed`);
      } else {
        console.log(`⏳ Panier pas encore abandonné (${timeSinceCart.toFixed(1)} < ${timeoutMinutes} min)`);
      }
    });
    
    const totalCartViews = allEvents.filter(e => e.eventType === 'cart_viewed').length;
    const result = {
      abandonedCarts: abandonedCarts.slice(0, 10),
      totalAbandoned: abandonedCarts.length,
      totalCartViews,
      abandonmentRate: this.calculateAbandonmentRate(abandonedCarts.length, allEvents),
      recentAbandoned: abandonedCarts.filter(cart => cart.minutesAgo < 60),
      highPriority: abandonedCarts.filter(cart => cart.recoveryPriority === 'high')
    };
    
    console.log(`📊 [EventsService] Résultat analyse: ${result.totalAbandoned} paniers abandonnés sur ${totalCartViews} vues`);
    return result;
  }

  /**
   * Calcule la priorité de récupération (logique métier)
   */
  calculateRecoveryPriority(cartEvent, minutesAgo) {
    const cartValue = cartEvent.cart?.totalPrice || 0;
    
    if (cartValue > 100 && minutesAgo < 120) return 'high';
    if (cartValue > 50 && minutesAgo < 240) return 'medium';
    return 'low';
  }

  /**
   * Calcule le taux d'abandon avec logique métier
   */
  calculateAbandonmentRate(abandonedCount, allEvents) {
    const totalCartViews = allEvents.filter(e => e.eventType === 'cart_viewed').length;
    return totalCartViews > 0 ? ((abandonedCount / totalCartViews) * 100).toFixed(2) : '0.00';
  }
}
