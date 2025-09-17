export const API_CONFIG = {
  ANALYTICS_URL: "https://355b31cfbe6f.ngrok-free.app/api/events",
  DEFAULT_LIMIT: 3,
  CACHE_DURATION: 5 * 60 * 1000, 
};

export const UI_CONFIG = {
  DEFAULT_TITLE: 'Produits recommandés pour vous',
  MAX_PRODUCTS: 5,
  LOADING_ITEMS: 3,
};

export const STOREFRONT_QUERY = `
  query getProducts($first: Int!) {
    products(first: $first) {
      edges {
        node {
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
  }
`;