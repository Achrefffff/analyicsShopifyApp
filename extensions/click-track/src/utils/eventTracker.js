// extensions/click-track/src/utils/eventTracker.js
export class EventTracker {
  constructor(settings, browser) {
    this.settings = settings;
    this.browser = browser;
    this.apiEndpoint = settings.apiEndpoint;
    this.retryQueue = [];
    this.cartTimeout = null;
  }

  /**
   * Récupère ou crée un ID visiteur unique
   */
  async getOrCreateVisitorId() {
    try {
      let visitorId = await this.browser.localStorage.getItem(
        "clicktrack_visitor_id",
      );

      if (!visitorId) {
        visitorId = this.generateVisitorId();
        await this.browser.localStorage.setItem(
          "clicktrack_visitor_id",
          visitorId,
        );
      }

      return visitorId;
    } catch (error) {
      console.error(
        "[EventTracker] Erreur lors de la récupération du visitor ID:",
        error,
      );
      return this.generateVisitorId();
    }
  }

  /**
   * Génère un ID visiteur unique
   */
  generateVisitorId() {
    return (
      "visitor_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9)
    );
  }

  /**
   * Envoie les données au serveur
   */
  async sendToServer(data) {
    try {
      const response = await fetch(this.apiEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Shop-Domain": data.shopDomain || "unknown",
        },
        body: JSON.stringify(data),
        keepalive: true,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      console.log(
        "[EventTracker] Données envoyées avec succès:",
        data.eventType,
      );

      // Marquer comme envoyé si c'était dans la queue de retry
      this.markAsSent(data.id);
    } catch (error) {
      console.error("[EventTracker] Erreur lors de l'envoi:", error);
      // Ajouter à la queue de retry
      this.addToRetryQueue(data);
    }
  }

  /**
   * Sauvegarde localement pour retry
   */
  async saveLocally(data) {
    try {
      const queueKey = "clicktrack_retry_queue";
      const existingQueue = await this.browser.localStorage.getItem(queueKey);
      let queue = existingQueue ? JSON.parse(existingQueue) : [];

      // Ajouter le nouvel événement
      queue.push({
        ...data,
        retryCount: 0,
        timestamp: Date.now(),
      });

      // Garder seulement les 50 derniers événements
      if (queue.length > 50) {
        queue = queue.slice(-50);
      }

      await this.browser.localStorage.setItem(queueKey, JSON.stringify(queue));
    } catch (error) {
      console.error(
        "[EventTracker] Erreur lors de la sauvegarde locale:",
        error,
      );
    }
  }

  /**
   * Configuration du tracking d'abandon de panier
   */
  async setupCartAbandonmentTracking(analytics, dataProcessor, visitorId) {
    let lastCartState = null;

    analytics.subscribe("cart_viewed", async (event) => {
      // Sauvegarder l'état actuel du panier
      lastCartState = {
        cartId: event.data?.cart?.id,
        items: event.data?.cart?.lines || [],
        timestamp: Date.now(),
        visitorId: visitorId,
      };

      // Programmer la vérification d'abandon dans 30 minutes
      if (this.cartTimeout) {
        clearTimeout(this.cartTimeout);
      }

      this.cartTimeout = setTimeout(
        async () => {
          await this.checkCartAbandonment(lastCartState, dataProcessor);
        },
        30 * 60 * 1000,
      ); // 30 minutes
    });

    // Annuler le timeout si checkout est commencé
    analytics.subscribe("checkout_started", () => {
      if (this.cartTimeout) {
        clearTimeout(this.cartTimeout);
        this.cartTimeout = null;
      }
    });
  }

  /**
   * Vérification d'abandon de panier
   */
  async checkCartAbandonment(cartState, dataProcessor) {
    if (!cartState || !cartState.items.length) return;

    try {
      const abandonmentData = dataProcessor.processCartAbandonment(cartState);
      await this.sendToServer(abandonmentData);
      await this.saveLocally(abandonmentData);

      console.log(
        "[EventTracker] Abandon de panier détecté:",
        cartState.cartId,
      );
    } catch (error) {
      console.error(
        "[EventTracker] Erreur lors du traitement d'abandon:",
        error,
      );
    }
  }

  /**
   * Ajouter à la queue de retry
   */
  addToRetryQueue(data) {
    this.retryQueue.push({
      ...data,
      retryCount: (data.retryCount || 0) + 1,
      nextRetry: Date.now() + 60000 * Math.pow(2, data.retryCount || 0), // Backoff exponentiel
    });
  }

  /**
   * Marquer comme envoyé
   */
  markAsSent(dataId) {
    this.retryQueue = this.retryQueue.filter((item) => item.id !== dataId);
  }

  /**
   * Traiter la queue de retry
   */
  async processRetryQueue() {
    const now = Date.now();
    const itemsToRetry = this.retryQueue.filter(
      (item) => item.nextRetry <= now && item.retryCount < 5,
    );

    for (const item of itemsToRetry) {
      try {
        await this.sendToServer(item);
      } catch (error) {
        console.error("[EventTracker] Échec du retry pour:", item.id);
        this.addToRetryQueue(item);
      }
    }

    // Nettoyer les éléments trop anciens ou avec trop de tentatives
    this.retryQueue = this.retryQueue.filter(
      (item) =>
        item.retryCount < 5 && now - item.timestamp < 24 * 60 * 60 * 1000,
    );
  }
}
