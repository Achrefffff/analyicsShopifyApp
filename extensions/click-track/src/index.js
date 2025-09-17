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

  const eventTracker = new EventTracker(settings, browser);
  const dataProcessor = new DataProcessor();

  const visitorId = await eventTracker.getOrCreateVisitorId();
  console.log("[ClickTracker] Visitor ID:", visitorId);

  const eventsToTrack = [
    "product_viewed",
    "checkout_started",
    "checkout_completed",
    "collection_viewed",
    "cart_viewed",
    "cart_abandoned",
  ];

  eventsToTrack.forEach((eventName) => {
    analytics.subscribe(eventName, async (event) => {
      try {
        console.log(`[ClickTracker] Événement capturé: ${eventName}`, event);

        const processedData = dataProcessor.processEvent(
          eventName,
          event,
          visitorId,
        );

        await eventTracker.sendToServer(processedData);

        await eventTracker.saveLocally(processedData);
      } catch (error) {
        console.error(
          `[ClickTracker] Erreur lors du traitement de ${eventName}:`,
          error,
        );
      }
    });
  });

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
