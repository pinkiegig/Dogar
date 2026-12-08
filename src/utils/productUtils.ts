import { Product, Order } from '../types';

/**
 * Calculates total units sold for a product, combining baseline soldCount with dynamic order volume.
 */
export function getProductSalesCount(product: Product, orders?: Order[]): number {
  const baseCount = product.soldCount ?? 0;
  if (!orders || orders.length === 0) {
    return baseCount;
  }

  const dynamicSold = orders
    .filter(o => o.orderStatus !== 'Cancelled')
    .flatMap(o => o.items || [])
    .filter(item => item.productId === product.id)
    .reduce((sum, item) => sum + (item.quantity || 1), 0);

  return baseCount + dynamicSold;
}

/**
 * Sorts products strictly by total sales volume in descending order (highest-selling items on top).
 * If sales counts are equal, preserves order or sorts alphabetically.
 */
export function sortProductsBySales(products: Product[], orders?: Order[]): Product[] {
  if (!products || products.length <= 1) return products || [];

  return [...products].sort((a, b) => {
    const salesA = getProductSalesCount(a, orders);
    const salesB = getProductSalesCount(b, orders);

    if (salesB !== salesA) {
      return salesB - salesA; // Highest sales first
    }
    return (a.name || '').localeCompare(b.name || '');
  });
}

/**
 * Returns a human-friendly sales badge label.
 */
export function formatSalesLabel(salesCount: number, baseUnit: string = 'KG'): string {
  if (salesCount >= 1000) {
    return `${(salesCount / 1000).toFixed(1)}k sold`;
  }
  return `${salesCount} sold`;
}
