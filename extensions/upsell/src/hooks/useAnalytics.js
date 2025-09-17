import { useState, useEffect } from 'react';
import { API_CONFIG } from '../utils/constants';

export const useAnalytics = () => {
  const [topProducts, setTopProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchTopProducts();
  }, []);

  const fetchTopProducts = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`${API_CONFIG.ANALYTICS_URL}?action=dashboard`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      
      const products = data?.data?.topProducts || [];
      setTopProducts(products);
      
    } catch (err) {
      console.error('[UpsellAnalytics] Erreur:', err);
      setError(err.message);
      setTopProducts([]);  
    } finally {
      setLoading(false);
    }
  };

  const trackUpsellEvent = async (eventType, productData) => {
    try {
      await fetch(API_CONFIG.ANALYTICS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          eventType,
          timestamp: Date.now(),
          visitorId: `checkout_${Date.now()}`,
          shopDomain: 'checkout',
          properties: {
            source: 'checkout_upsell',
            ...productData,
          },
        }),
      });
    } catch (err) {
      console.error('[UpsellAnalytics] Tracking error:', err);
    }
  };

  return {
    topProducts,
    loading,
    error,
    trackUpsellEvent,
    refetch: fetchTopProducts,
  };
};