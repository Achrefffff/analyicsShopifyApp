export const filterAvailableProducts = (products, cartLines, maxProducts = 3) => {
  if (!products || !Array.isArray(products)) return [];
  
  const cartProductIds = new Set(
    cartLines?.map(line => line.merchandise?.product?.id).filter(Boolean) || []
  );
  
  return products
    .filter(product => {
      if (cartProductIds.has(product.id)) return false;
      
      const firstVariant = product.variants?.edges?.[0]?.node;
      return firstVariant?.availableForSale;
    })
    .slice(0, maxProducts);
};

export const formatProductForDisplay = (product) => {
  const firstVariant = product.variants?.edges?.[0]?.node;
  const price = product.priceRange?.minVariantPrice;
  
  console.log('🔍 Formatage produit:', {
    productId: product.id,
    variantId: firstVariant?.id,
    title: product.title
  });
  
  return {
    id: product.id,
    variantId: firstVariant?.id,  
    title: product.title,
    handle: product.handle,
    image: product.featuredImage?.url,
    imageAlt: product.featuredImage?.altText || product.title,
    price: price?.amount,
    currencyCode: price?.currencyCode,
    available: firstVariant?.availableForSale || false,
  };
};