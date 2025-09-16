// extensions/click-track/src/index.js
import { register } from "@shopify/web-pixels-extension";
import { EventTracker } from "./utils/eventTracker.js";
import { DataProcessor } from "./utils/dataProcessor.js";

register(async ({ analytics, browser, settings }) => {
  if (!settings?.apiEndpoint) {
    console.warn(
      "[ClickTracker] API Endpoint non configuré, tracking désactivé",
    );
    return;
  }

  if (settings.trackingEnabled !== "1") {
    console.info("[ClickTracker] Tracking désactivé via les paramètres");
    return;
  }

  // Initialisation du tracker et du processeur de données
  const eventTracker = new EventTracker(settings, browser);
  const dataProcessor = new DataProcessor();

  // Récupération ou génération d'un ID visiteur unique
  const visitorId = await eventTracker.getOrCreateVisitorId();
  console.log("[ClickTracker] Visitor ID:", visitorId);

  // Liste des événements à suivre
  const eventsToTrack = [
    "product_viewed",
    "checkout_started",
    "checkout_completed",
    "collection_viewed",
    "cart_viewed",
    "cart_abandoned",
  ];

  // Abonnement aux événements
  eventsToTrack.forEach((eventName) => {
    analytics.subscribe(eventName, async (event) => {
      try {
        console.log(`[ClickTracker] Événement capturé: ${eventName}`, event);

        // Traitement des données d'événement
        const processedData = dataProcessor.processEvent(
          eventName,
          event,
          visitorId,
        );

        // Envoi au serveur
        await eventTracker.sendToServer(processedData);

        // Sauvegarde locale pour retry si nécessaire
        await eventTracker.saveLocally(processedData);
      } catch (error) {
        console.error(
          `[ClickTracker] Erreur lors du traitement de ${eventName}:`,
          error,
        );
      }
    });
  });

  // Gestion spéciale pour l'abandon de panier
  if (
    eventsToTrack.includes("cart_viewed") ||
    eventsToTrack.includes("cart_abandoned")
  ) {
    await eventTracker.setupCartAbandonmentTracking(
      analytics,
      dataProcessor,
      visitorId,
    );
  }



  console.log(
    "[ClickTracker] Extension initialisée avec succès pour la boutique:",
    settings.shopName,
  );
});
