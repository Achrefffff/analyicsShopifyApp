import {
  BlockStack,
  Heading,
  Text,
  Divider,
  Banner,
} from '@shopify/ui-extensions/checkout';
import { ProductCard } from './ProductCard';
import { UI_CONFIG } from '../utils/constants';

export const UpsellSection = (root, { 
  products, 
  loading, 
  error, 
  onAddToCart, 
  settings 
}) => {
  const title = settings?.title || UI_CONFIG.DEFAULT_TITLE;
  const maxProducts = Math.min(
    settings?.max_products || UI_CONFIG.MAX_PRODUCTS, 
    UI_CONFIG.MAX_PRODUCTS
  );

  if (error) {
    return root.createComponent(
      Banner,
      { status: 'critical' },
      `Erreur lors du chargement des recommandations: ${error}`
    );
  }

  if (!loading && (!products || products.length === 0)) {
    return null; 
  }

  const displayProducts = loading 
    ? Array(UI_CONFIG.LOADING_ITEMS).fill(null) 
    : products.slice(0, maxProducts);

  return root.createComponent(
    BlockStack,
    { spacing: 'base' },
    [
      root.createComponent(
        Heading,
        { level: 2 },
        title
      ),
      
      root.createComponent(Divider),
      
      root.createComponent(
        BlockStack,
        { spacing: 'base' },
        displayProducts.map((product, index) => 
          ProductCard(root, {
            product,
            onAddToCart,
            loading: loading || !product,
            key: loading ? `loading-${index}` : product?.id || index,
          })
        )
      ),
      
      !loading && products.length > 0 && root.createComponent(
        Text,
        { size: 'small', appearance: 'subdued' },
        'Basé sur les produits les plus consultés'
      ),
    ]
  );
};