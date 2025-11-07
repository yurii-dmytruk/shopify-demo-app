import {
  reactExtension,
  Banner,
  BlockStack,
  InlineStack,
  Text,
  Button,
  useApi,
  useApplyCartLinesChange,
} from "@shopify/ui-extensions-react/checkout";
import { useState, useEffect } from "react";

// 1. Вибираємо extension target
export default reactExtension("purchase.checkout.block.render", () => (
  <Extension />
));

// 2. Поріг для показу upsell ($50)
const THRESHOLD = 50.0;

// 3. Масив додаткових товарів
const upsellProducts = [
  {
    id: "upsell-1",
    title: "Premium Phone Case",
    description: "Захистіть свій пристрій міцним чохлом",
    price: 15.99,
    image: "📦",
    variantId: "gid://shopify/ProductVariant/48938381058350",
  },
  {
    id: "upsell-2",
    title: "Wireless Charger",
    description: "Швидка бездротова зарядка",
    price: 24.99,
    image: "🔌",
    variantId: "gid://shopify/ProductVariant/48938381091118",
  },
];

function Extension() {
  const { cost, i18n } = useApi();
  const applyCartLinesChange = useApplyCartLinesChange();

  const [isVisible, setIsVisible] = useState(false);
  const [loadingProductId, setLoadingProductId] = useState(null);

  // Log component initialization
  useEffect(() => {
    console.log("[Upsell Extension] Component initialized");
    console.log("[Upsell Extension] Threshold:", THRESHOLD);
    console.log("[Upsell Extension] Available upsell products:", upsellProducts.length);
  }, []);

  // 4. Перевіряємо загальну суму замовлення
  useEffect(() => {
    if (cost?.totalAmount?.amount) {
      const cartTotal = parseFloat(cost.totalAmount.amount);
      const shouldBeVisible = cartTotal < THRESHOLD;
      
      console.log("[Upsell Extension] Cart total updated:", {
        cartTotal,
        threshold: THRESHOLD,
        shouldBeVisible,
        currency: cost.totalAmount.currencyCode,
      });
      
      // 5. Показуємо блок якщо сума < $50, ховаємо якщо >= $50
      setIsVisible(shouldBeVisible);
    } else {
      console.log("[Upsell Extension] Cost data not available yet:", cost);
    }
  }, [cost]);

  // Якщо сума >= $50, не показуємо блок
  if (!isVisible) {
    console.log("[Upsell Extension] Component hidden - cart total >= threshold");
    return null;
  }

  console.log("[Upsell Extension] Component visible - rendering upsell products");

  // 8. Функція додавання товару в корзину
  const addToCart = async (product) => {
    console.log("[Upsell Extension] Adding product to cart:", {
      productId: product.id,
      title: product.title,
      variantId: product.variantId,
      price: product.price,
    });

    setLoadingProductId(product.id);

    try {
      const result = await applyCartLinesChange({
        type: "addCartLine",
        merchandiseId: product.variantId,
        quantity: 1,
      });

      console.log("[Upsell Extension] Cart line change result:", result);

      if (result.type === "error") {
        console.error("[Upsell Extension] Помилка додавання в корзину:", result.message);
      } else if (result.type === "success") {
        console.log("[Upsell Extension] Product successfully added to cart:", product.title);
      }
    } catch (error) {
      console.error("[Upsell Extension] Помилка при додаванні товару:", error);
    } finally {
      setLoadingProductId(null);
      console.log("[Upsell Extension] Loading state reset");
    }
  };

  // Форматування ціни
  const formatPrice = (price) => {
    return i18n.formatCurrency(price);
  };

  // Скільки ще потрібно додати до $50
  const remainingAmount = THRESHOLD - parseFloat(cost?.totalAmount?.amount || 0);
  
  console.log("[Upsell Extension] Rendering UI:", {
    remainingAmount,
    isVisible,
    loadingProductId,
    cartTotal: cost?.totalAmount?.amount,
  });

  // 9. UI компоненти (Polaris)
  return (
    <Banner title="🎁 Доповніть своє замовлення" status="info">
      <BlockStack spacing="tight">
        <Text size="small" appearance="subdued">
          Додайте ще {formatPrice(remainingAmount)} для безкоштовної доставки!
        </Text>

        <BlockStack spacing="base">
          {upsellProducts.map((product) => (
            <InlineStack
              key={product.id}
              spacing="base"
              blockAlignment="center"
              border="base"
              padding="base"
              cornerRadius="base"
            >
              {/* Іконка товару */}
              <Text size="extraLarge">{product.image}</Text>

              {/* Інформація про товар */}
              <BlockStack spacing="extraTight">
                <Text size="medium" emphasis="bold">
                  {product.title}
                </Text>
                <Text size="small" appearance="subdued">
                  {product.description}
                </Text>
                <Text size="medium" emphasis="bold">
                  {formatPrice(product.price)}
                </Text>
              </BlockStack>

              {/* 6 & 7. Кнопка "Add to cart" для кожного товару */}
              <Button
                kind="secondary"
                loading={loadingProductId === product.id}
                disabled={loadingProductId !== null}
                onPress={() => addToCart(product)}
              >
                Додати в корзину
              </Button>
            </InlineStack>
          ))}
        </BlockStack>
      </BlockStack>
    </Banner>
  );
}