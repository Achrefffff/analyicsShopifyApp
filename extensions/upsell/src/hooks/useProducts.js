import { useState, useEffect } from 'react';
import { STOREFRONT_QUERY, API_CONFIG } from '../utils/constants';

export const useProducts = (api, topProductIds = []) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (topProductIds.length > 0) {
      fetchProducts();
    } else {
      fetchDefaultProducts();
    }
  }, [topProductIds]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError(null);

      const productQuery = `
        query getSpecificProducts($ids: [ID!]!) {
          nodes(ids: $ids) {
            ... on Product {
              id
              title
              handle
              featuredImage {
                url
                altText
              }
              priceRange {
                minVariantPrice {
                  amount
                  currencyCode
                }
              }
              variants(first: 1) {
                edges {
                  node {
                    id
                    availableForSale
                  }
                }
              }
            }
          }
        }
      `;

      const result = await api.query(productQuery, {
        variables: { ids: topProductIds },
      });

      if (result?.data?.nodes) {
        setProducts(result.data.nodes.filter(Boolean));
      }
    } catch (err) {
      console.error('[UpsellProducts] Erreur:', err);
      setError(err.message);
      fetchDefaultProducts();
    } finally {
      setLoading(false);
    }
  };

  const fetchDefaultProducts = async () => {
    try {
      setLoading(true);
      
      const result = await api.query(STOREFRONT_QUERY, {
        variables: { first: API_CONFIG.DEFAULT_LIMIT },
      });

      if (result?.data?.products?.edges) {
        const productNodes = result.data.products.edges.map(edge => edge.node);
        setProducts(productNodes);
      }
    } catch (err) {
      console.error('[UpsellProducts] Erreur fallback:', err);
      setError(err.message);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  return {
    products,
    loading,
    error,
    refetch: topProductIds.length > 0 ? fetchProducts : fetchDefaultProducts,
  };
};