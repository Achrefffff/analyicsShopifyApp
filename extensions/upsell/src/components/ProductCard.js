import {
  InlineLayout,
  Image,
  BlockStack,
  Text,
  Button,
  SkeletonImage,
  SkeletonText,
} from '@shopify/ui-extensions/checkout';

export const ProductCard = (root, { product, onAddToCart, loading = false }) => {
  if (loading) {
    return root.createComponent(
      InlineLayout,
      { spacing: 'base', blockAlignment: 'center' },
      [
        root.createComponent(SkeletonImage, { aspectRatio: 1, blockSize: 64 }),
        root.createComponent(
          BlockStack,
          { spacing: 'extraTight' },
          [
            root.createComponent(SkeletonText, { inlineSize: 'large' }),
            root.createComponent(SkeletonText, { inlineSize: 'small' }),
          ]
        ),
      ]
    );
  }

  if (!product) return null;

  const formattedPrice = product.price 
    ? `${parseFloat(product.price).toFixed(2)} ${product.currencyCode || '€'}`
    : 'Prix non disponible';

  return root.createComponent(
    InlineLayout,
    { 
      spacing: 'base', 
      blockAlignment: 'center',
      border: 'base',
      borderRadius: 'base',
      padding: 'base'
    },
    [
      product.image && root.createComponent(
        Image,
        {
          source: product.image,
          alt: product.imageAlt,
          aspectRatio: 1,
          blockSize: 64,
          borderRadius: 'base',
        }
      ),
      
      root.createComponent(
        BlockStack,
        { spacing: 'extraTight', inlineAlignment: 'start' },
        [
          root.createComponent(
            Text,
            { size: 'medium', emphasis: 'strong' },
            product.title
          ),
          root.createComponent(
            Text,
            { size: 'small', appearance: 'subdued' },
            formattedPrice
          ),
        ]
      ),
      
      root.createComponent(
        Button,
        {
          kind: 'secondary',
          size: 'small',
          onPress: () => onAddToCart(product),
          disabled: !product.available,
        },
        product.available ? 'Ajouter' : 'Indisponible'
      ),
    ]
  );
};