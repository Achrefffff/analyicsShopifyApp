import {
  extension,
  BlockStack,
  Text,
  Button,
  InlineLayout,
  Image,
  View,
} from "@shopify/ui-extensions/checkout";

export default extension("purchase.checkout.block.render", (root, api) => {
  init();

  async function init() {
    try {
      const products = await loadRealProducts();
      renderUpsellSection(products);
    } catch (error) {
      console.error("Erreur chargement:", error);
      renderError();
    }
  }

  function renderUpsellSection(products) {
    if (products.length === 0) {
      return; 
    }

    const components = [
      root.createComponent(
        Text,
        {
          size: "medium",
          emphasis: "strong",
          appearance: "decorative",
        },
        "✨ Produits recommandés",
      ),
    ];

    products.forEach((product) => {
      components.push(
        root.createComponent(
          View,
          {
            border: "base",
            padding: "tight",
            borderRadius: "base",
            background: "base",
          },
          [
            root.createComponent(
              InlineLayout,
              {
                spacing: "tight",
                blockAlignment: "center",
                columns: [60, "fill", 80], 
              },
              [
                root.createComponent(Image, {
                  source:
                    product.image ||
                    "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIGZpbGw9IiNGNUY1RjUiLz48cGF0aCBkPSJNMjAgMTBMMjUgMTVIMTVMMjAgMTBaIiBmaWxsPSIjQ0NDIi8+PHBhdGggZD0iTTEwIDMwSDMwVjE4SDEwVjMwWiIgZmlsbD0iI0NDQyIvPjwvc3ZnPg==",
                  alt: product.imageAlt,
                  aspectRatio: 1,
                  cornerRadius: "small",
                  blockSize: 50,
                  inlineSize: 50,
                }),

                root.createComponent(BlockStack, { spacing: "extraTight" }, [
                  root.createComponent(
                    Text,
                    {
                      size: "small",
                      emphasis: "strong",
                    },
                    product.title,
                  ),
                  root.createComponent(
                    Text,
                    {
                      size: "extraSmall",
                      appearance: "subdued",
                    },
                    `${product.currencyCode} ${product.price}`,
                  ),
                ]),

                root.createComponent(
                  View,
                  { maxInlineSize: 80 },
                  root.createComponent(
                    Button,
                    {
                      kind: "plain",
                      size: "extraSmall",
                      onPress: () => handleAddToCart(product),
                    },
                    "+",
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    });

    root.replaceChildren(
      root.createComponent(
        View,
        {
          padding: "base",
          background: "subdued",
          borderRadius: "base",
        },
        root.createComponent(BlockStack, { spacing: "tight" }, components),
      ),
    );
  }

  async function handleAddToCart(product) {
    try {
      const result = await api.applyCartLinesChange({
        type: "addCartLine",
        merchandiseId: product.variantId,
        quantity: 1,
      });

      if (result.type === "success") {
        showTemporaryMessage("Produit ajouté !", "success");
      } else {
        showTemporaryMessage("Erreur lors de l'ajout", "error");
      }
    } catch (error) {
      showTemporaryMessage("Erreur technique", "error");
    }
  }

  function renderError() {
    const errorComponent = root.createComponent(
      View,
      {
        padding: "base",
        background: "critical",
        borderRadius: "base",
      },
      root.createComponent(BlockStack, { spacing: "tight" }, [
        root.createComponent(
          Text,
          {
            size: "small",
            appearance: "critical",
            emphasis: "strong",
          },
          "⚠️ Erreur de chargement",
        ),
        root.createComponent(
          Text,
          {
            size: "extraSmall",
            appearance: "subdued",
          },
          "Impossible de charger les recommandations",
        ),
      ]),
    );

    root.replaceChildren(errorComponent);
  }

  async function loadRealProducts() {
    const storefrontQuery = `
      query getProducts($first: Int!) {
        products(first: $first) {
          edges {
            node {
              id
              title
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

    const result = await api.query(storefrontQuery, {
      variables: { first: 3 },
    });

    if (result?.data?.products?.edges) {
      return result.data.products.edges
        .map((edge) => {
          const product = edge.node;
          const variant = product.variants?.edges?.[0]?.node;
          const price = product.priceRange?.minVariantPrice;

          const truncatedTitle =
            product.title.length > 30
              ? product.title.substring(0, 30) + "..."
              : product.title;

          return {
            id: product.id,
            title: truncatedTitle,
            price: parseFloat(price?.amount || 0).toFixed(2),
            currencyCode: price?.currencyCode || "EUR",
            variantId: variant?.id,
            image: product.featuredImage?.url,
            imageAlt: product.featuredImage?.altText || product.title,
          };
        })
        .filter((p) => p.variantId && p.image); 
    }

    return [];
  }

  function showTemporaryMessage(message, type = "info") {
    const messageComponent = root.createComponent(
      View,
      {
        position: "fixed",
        inlineStart: "50%",
        blockStart: "20px",
        padding: "tight",
        background: type === "error" ? "critical" : "success",
        borderRadius: "base",
      },
      root.createComponent(
        Text,
        {
          size: "small",
          color: "base",
          emphasis: "strong",
        },
        message,
      ),
    );

    root.appendChild(messageComponent);
    setTimeout(() => {
      try {
        root.removeChild(messageComponent);
      } catch (e) {
        
      }
    }, 2000);
  }
});
