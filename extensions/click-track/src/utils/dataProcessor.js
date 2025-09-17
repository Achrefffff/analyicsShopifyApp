export class DataProcessor {
  constructor() {
    this.sessionId = this.generateSessionId();
  }

  
  generateSessionId() {
    return (
      "session_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9)
    );
  }

  
  processEvent(eventType, event, visitorId) {
    const baseData = this.createBaseEventData(eventType, event, visitorId);

    switch (eventType) {
      case "product_viewed":
        return this.processProductViewed(baseData, event);

      case "checkout_started":
        return this.processCheckoutStarted(baseData, event);

      case "checkout_completed":
        return this.processCheckoutCompleted(baseData, event);

      case "collection_viewed":
        return this.processCollectionViewed(baseData, event);

      case "cart_viewed":
        return this.processCartViewed(baseData, event);

      default:
        return baseData;
    }
  }

  
  createBaseEventData(eventType, event, visitorId) {
    return {
      id: this.generateEventId(),
      eventType: eventType,
      visitorId: visitorId,
      sessionId: this.sessionId,
      timestamp: new Date().toISOString(),
      shopDomain: event.context?.document?.location?.host || "unknown",
      url: event.context?.document?.location?.href || "",
      referrer: event.context?.document?.referrer || "",
      userAgent: event.context?.navigator?.userAgent || "",
      language: event.context?.navigator?.language || "",
      screenResolution: `${event.context?.screen?.width || 0}x${event.context?.screen?.height || 0}`,
      context: {
        page: event.context?.page || {},
        customer: event.data?.customer || null,
        cart: event.data?.cart || null,
      },
    };
  }

  
  processProductViewed(baseData, event) {
    return {
      ...baseData,
      product: {
        id: event.data?.productVariant?.product?.id || null,
        title: event.data?.productVariant?.product?.title || "",
        vendor: event.data?.productVariant?.product?.vendor || "",
        type: event.data?.productVariant?.product?.type || "",
        price: event.data?.productVariant?.price?.amount || 0,
        currency: event.data?.productVariant?.price?.currencyCode || "EUR",
        variant: {
          id: event.data?.productVariant?.id || null,
          title: event.data?.productVariant?.title || "",
          sku: event.data?.productVariant?.sku || "",
          price: event.data?.productVariant?.price?.amount || 0,
        },
      },
    };
  }

 
  processCheckoutStarted(baseData, event) {
    return {
      ...baseData,
      checkout: {
        id: event.data?.checkout?.id || null,
        token: event.data?.checkout?.token || "",
        totalPrice: event.data?.checkout?.totalPrice?.amount || 0,
        currency: event.data?.checkout?.totalPrice?.currencyCode || "EUR",
        lineItemsCount: event.data?.checkout?.lineItems?.length || 0,
        lineItems: (event.data?.checkout?.lineItems || []).map((item) => ({
          id: item.id,
          title: item.title,
          quantity: item.quantity,
          price: item.variant?.price?.amount || 0,
          product: {
            id: item.variant?.product?.id,
            title: item.variant?.product?.title,
          },
        })),
      },
    };
  }

  
  processCheckoutCompleted(baseData, event) {
    return {
      ...baseData,
      order: {
        id: event.data?.checkout?.order?.id || null,
        orderNumber: event.data?.checkout?.order?.orderNumber || "",
        totalPrice: event.data?.checkout?.totalPrice?.amount || 0,
        currency: event.data?.checkout?.totalPrice?.currencyCode || "EUR",
        subtotalPrice: event.data?.checkout?.subtotalPrice?.amount || 0,
        totalTax: event.data?.checkout?.totalTax?.amount || 0,
        lineItemsCount: event.data?.checkout?.lineItems?.length || 0,
        lineItems: (event.data?.checkout?.lineItems || []).map((item) => ({
          id: item.id,
          title: item.title,
          quantity: item.quantity,
          price: item.variant?.price?.amount || 0,
          product: {
            id: item.variant?.product?.id,
            title: item.variant?.product?.title,
          },
        })),
      },
    };
  }

 
  processCollectionViewed(baseData, event) {
    return {
      ...baseData,
      collection: {
        id: event.data?.collection?.id || null,
        title: event.data?.collection?.title || "",
        handle: event.data?.collection?.handle || "",
        productCount: event.data?.collection?.productCount || 0,
      },
    };
  }

  
  processCartViewed(baseData, event) {
    return {
      ...baseData,
      cart: {
        id: event.data?.cart?.id || `cart_${Date.now()}`,
        token: event.data?.cart?.token || "",
        totalQuantity: event.data?.cart?.totalQuantity || 0,
        totalPrice: event.data?.cart?.cost?.totalAmount?.amount || 0,
        cost: {
          totalAmount: event.data?.cart?.cost?.totalAmount?.amount || 0,
          currency: event.data?.cart?.cost?.totalAmount?.currencyCode || "EUR",
        },
        lines: (event.data?.cart?.lines || []).map((line) => ({
          id: line.id,
          quantity: line.quantity,
          merchandise: {
            id: line.merchandise?.id,
            title: line.merchandise?.title,
            price: line.merchandise?.price?.amount || 0,
            product: {
              id: line.merchandise?.product?.id,
              title: line.merchandise?.product?.title,
            },
          },
        })),
      },
    };
  }

 
  processCartAbandonment(cartState) {
    return {
      id: this.generateEventId(),
      eventType: "cart_abandoned",
      visitorId: cartState.visitorId,
      sessionId: this.sessionId,
      timestamp: new Date().toISOString(),
      abandonmentTime: cartState.timestamp,
      cart: {
        id: cartState.cartId,
        items: cartState.items,
        itemCount: cartState.items.length,
        estimatedValue: cartState.items.reduce((total, item) => {
          return (
            total +
            (item.merchandise?.price?.amount || 0) * (item.quantity || 1)
          );
        }, 0),
      },
    };
  }

  generateEventId() {
    return "evt_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
  }

  
  validateEventData(data) {
    const required = ["id", "eventType", "visitorId", "timestamp"];

    for (const field of required) {
      if (!data[field]) {
        throw new Error(`Champ requis manquant: ${field}`);
      }
    }

    return true;
  }

  
  sanitizeData(data) {
    const cleaned = JSON.parse(
      JSON.stringify(data, (key, value) => {
        return value === null || value === undefined ? undefined : value;
      }),
    );

    this.limitStringLength(cleaned, 1000);

    return cleaned;
  }

  
  limitStringLength(obj, maxLength) {
    for (const key in obj) {
      if (typeof obj[key] === "string" && obj[key].length > maxLength) {
        obj[key] = obj[key].substring(0, maxLength) + "...";
      } else if (typeof obj[key] === "object" && obj[key] !== null) {
        this.limitStringLength(obj[key], maxLength);
      }
    }
  }
}
