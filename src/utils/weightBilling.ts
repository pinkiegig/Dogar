import { CartItem, OrderItem } from '../types';

export const isKgBaseUnit = (baseUnit?: string): boolean =>
  (baseUnit || '').trim().toUpperCase() === 'KG';

export const isWeightedKgItem = (
  item: Pick<CartItem | OrderItem, 'selectedUnit' | 'customWeight'>
): boolean =>
  item.selectedUnit === 'Custom' &&
  typeof item.customWeight === 'number' &&
  Number.isFinite(item.customWeight) &&
  item.customWeight > 0;

export const clampGram = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(999, Math.trunc(value)));
};

export const clampKg = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.trunc(value));
};

export const normalizeWeightParts = (
  kgInput: number,
  gramInput: number
): { kg: number; gram: number; totalKg: number } => {
  const kg = clampKg(kgInput);
  const gram = clampGram(gramInput);
  const totalKg = Number((kg + gram / 1000).toFixed(3));
  return { kg, gram, totalKg };
};

export const splitKgToParts = (totalKg: number): { kg: number; gram: number } => {
  if (!Number.isFinite(totalKg) || totalKg <= 0) {
    return { kg: 0, gram: 0 };
  }
  const totalGrams = Math.round(totalKg * 1000);
  const kg = Math.floor(totalGrams / 1000);
  const gram = totalGrams % 1000;
  return { kg, gram };
};

export const formatWeightKgGram = (totalKg: number): string => {
  const { kg, gram } = splitKgToParts(totalKg);
  if (kg > 0 && gram > 0) return `${kg} kg ${gram} g`;
  if (kg > 0) return `${kg} kg`;
  if (gram > 0) return `${gram} g`;
  return '0 kg';
};

export const computeWeightBilling = (
  sellingPricePerKg: number,
  buyingPricePerKg: number,
  totalKg: number,
  itemDiscount: number = 0
): {
  totalKg: number;
  grossSelling: number;
  lineSellingTotal: number;
  buyingCost: number;
  profit: number;
} => {
  const safeWeight = Number.isFinite(totalKg) && totalKg > 0 ? Number(totalKg.toFixed(3)) : 0;
  const grossSelling = Math.round((Number(sellingPricePerKg) || 0) * safeWeight);
  const cleanDiscount = Math.max(0, Math.round(Number(itemDiscount) || 0));
  const lineSellingTotal = Math.max(0, grossSelling - cleanDiscount);
  const buyingCost = Math.round((Number(buyingPricePerKg) || 0) * safeWeight);
  const profit = lineSellingTotal - buyingCost;
  return {
    totalKg: safeWeight,
    grossSelling,
    lineSellingTotal,
    buyingCost,
    profit
  };
};

export const getItemRatePerKg = (
  item: {
    ratePerKg?: number;
    basePrice?: number;
    unitPrice?: number;
    customWeight?: number;
  }
): number => {
  if (typeof item.ratePerKg === 'number' && Number.isFinite(item.ratePerKg) && item.ratePerKg > 0) {
    return item.ratePerKg;
  }
  if (typeof item.basePrice === 'number' && Number.isFinite(item.basePrice) && item.basePrice > 0) {
    return item.basePrice;
  }
  if (
    typeof item.unitPrice === 'number' &&
    typeof item.customWeight === 'number' &&
    item.customWeight > 0
  ) {
    return Math.round(item.unitPrice / item.customWeight);
  }
  return item.unitPrice || 0;
};

export const formatWeightedBillLine = (
  productName: string,
  totalKg: number,
  ratePerKg: number,
  lineTotal: number
): string => {
  const weightText = formatWeightKgGram(totalKg);
  const rateText = Math.round(ratePerKg).toLocaleString('en-PK');
  const totalText = Math.round(lineTotal).toLocaleString('en-PK');
  return `${productName} - ${weightText} x Rs. ${rateText}/KG = Rs. ${totalText}`;
};
