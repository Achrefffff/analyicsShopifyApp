
class CartRecoveryNudge {
  constructor() {
    this.lastActivity = Date.now();
    this.nudgeShown = false;
    this.dismissedToday = this.checkDismissedToday();
    this.countdownIntervals = new Map();

    this.initIfCartNotEmpty();
  }

  initIfCartNotEmpty() {
    fetch("/cart.js")
      .then((response) => response.json())
      .then((cart) => {
        if (cart.item_count > 0 && !this.dismissedToday) {
          this.init();
        }
      })
      .catch((error) => {
        console.log("Erreur lors de la vérification du panier:", error);
      });
  }

  init() {
    this.trackActivity();
    this.startInactivityCheck();

    this.listenToCartEvents();
  }

  trackActivity() {
    const events = [
      "mousedown",
      "mousemove",
      "keypress",
      "scroll",
      "touchstart",
      "click",
    ];

    events.forEach((event) => {
      document.addEventListener(
        event,
        () => {
          this.lastActivity = Date.now();
        },
        { passive: true },
      );
    });
  }

  listenToCartEvents() {
    document.addEventListener("cart_view", () => {
      this.hideNudge();
    });

    document.addEventListener("checkout_started", () => {
      this.hideNudge();
    });
  }

  startInactivityCheck() {
    setInterval(() => {
      this.checkInactivity();
    }, 5000);  
  }

  checkInactivity() {
    if (this.nudgeShown || this.dismissedToday) return;

    const nudgeElements = document.querySelectorAll("[data-nudge-delay]");

    nudgeElements.forEach((element) => {
      const delay = parseInt(element.dataset.nudgeDelay) * 1000;
      const inactiveTime = Date.now() - this.lastActivity;

      if (inactiveTime >= delay) {
        this.showNudge(element);
      }
    });
  }

  showNudge(element) {
    if (this.nudgeShown) return;

    this.nudgeShown = true;
    element.style.display = "block";

    setTimeout(() => {
      element.querySelector(".nudge-container").style.animation =
        "nudgeSlideIn 0.3s ease-out";
    }, 50);

    const countdownElement = element.querySelector(".countdown-timer");
    if (countdownElement) {
      this.startCountdown(element);
    }

    this.trackNudgeEvent("nudge_shown", {
      delay: element.dataset.nudgeDelay,
      cart_value: this.getCartValue(),
    });
  }

  startCountdown(nudgeElement) {
    const countdownElement = nudgeElement.querySelector(".countdown-timer");
    const minutes = parseInt(nudgeElement.dataset.countdownMinutes) || 15;
    let totalSeconds = minutes * 60;

    const interval = setInterval(() => {
      const mins = Math.floor(totalSeconds / 60);
      const secs = totalSeconds % 60;

      countdownElement.textContent = `${mins}:${secs.toString().padStart(2, "0")}`;

      if (totalSeconds <= 0) {
        clearInterval(interval);
        countdownElement.textContent = "Expiré !";

        setTimeout(() => {
          this.hideNudge();
        }, 2000);
      }

      totalSeconds--;
    }, 1000);

    this.countdownIntervals.set(nudgeElement.id, interval);
  }

  hideNudge() {
    const nudgeElements = document.querySelectorAll(".cart-recovery-nudge");

    nudgeElements.forEach((element) => {
      if (element.style.display !== "none") {
        element.style.display = "none";

        const intervalId = this.countdownIntervals.get(element.id);
        if (intervalId) {
          clearInterval(intervalId);
          this.countdownIntervals.delete(element.id);
        }
      }
    });

    this.nudgeShown = false;
  }

  dismissNudge(blockId) {
    this.hideNudge();
    this.setDismissedToday();

    this.trackNudgeEvent("nudge_dismissed", {
      block_id: blockId,
      method: "user_action",
    });
  }

  setDismissedToday() {
    const today = new Date().toDateString();
    localStorage.setItem("cart_nudge_dismissed", today);
    this.dismissedToday = true;
  }

  checkDismissedToday() {
    const today = new Date().toDateString();
    const dismissed = localStorage.getItem("cart_nudge_dismissed");
    return dismissed === today;
  }

  async getCartValue() {
    try {
      const response = await fetch("/cart.js");
      const cart = await response.json();
      return cart.total_price || 0;
    } catch (error) {
      return 0;
    }
  }

  getVisitorId() {
    let visitorId = localStorage.getItem('visitor_id');
    if (!visitorId) {
      visitorId = 'visitor_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('visitor_id', visitorId);
    }
    return visitorId;
  }

  getApiEndpointFromWebPixel() {
    try {
      const recentRequests = performance.getEntriesByType('resource')
        .filter(entry => entry.name.includes('/api/events'))
        .sort((a, b) => b.startTime - a.startTime);
      
      console.log('[CartRecovery] Requêtes trouvées:', recentRequests.length);
      if (recentRequests.length > 0) {
        console.log('[CartRecovery] URL détectée:', recentRequests[0].name);
        const url = new URL(recentRequests[0].name);
        return `${url.origin}${url.pathname}`;
      }
    } catch (error) {
      console.log('[CartRecovery] Impossible de détecter l\'URL du Web Pixel:', error);
    }
    return null;
  }

  async trackNudgeEvent(eventName, properties = {}) {
    try {
      const apiEndpoint = 'https://83d1c2905bbf.ngrok-free.app/api/events';
      
      console.log('[CartRecovery] URL utilisée:', apiEndpoint);
      
      const eventData = {
        eventType: eventName,
        timestamp: Date.now(),
        visitorId: this.getVisitorId(),
        shopDomain: window.Shopify?.shop || 'unknown',
        properties: {
          ...properties,
          user_agent: navigator.userAgent,
          page_url: window.location.href,
        }
      };

      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Shop-Domain': eventData.shopDomain,
        },
        body: JSON.stringify(eventData),
        keepalive: true,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      console.log(`[CartRecovery] Événement envoyé: ${eventName}`);
    } catch (error) {
      console.error('[CartRecovery] Erreur tracking:', error);
    }
  }
}

window.dismissNudge = function (blockId) {
  if (window.cartRecoveryNudge) {
    window.cartRecoveryNudge.dismissNudge(blockId);
  }
};

window.trackNudgeConversion = function (blockId) {
  if (window.cartRecoveryNudge) {
    window.cartRecoveryNudge.trackNudgeEvent('nudge_converted', {
      block_id: blockId,
      cart_value: window.cartRecoveryNudge.getCartValue(),
    });
  }
};

document.addEventListener("DOMContentLoaded", () => {
  window.cartRecoveryNudge = new CartRecoveryNudge();
});

document.addEventListener("shopify:section:load", () => {
  if (!window.cartRecoveryNudge) {
    window.cartRecoveryNudge = new CartRecoveryNudge();
  }
});
