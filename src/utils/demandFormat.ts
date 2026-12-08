import { DemandUnitType } from '../types';

export const formatPackNum = (n: number): string =>
  Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3)));

export const getQuickPackOptions = (unitType: DemandUnitType): number[] => {
  if (unitType === 'pcs') return [1, 2, 5, 10, 12];
  if (unitType === 'dozen') return [1, 2, 3, 5, 10];
  if (unitType === 'bundle') return [1, 2, 5, 10, 20];
  if (unitType === 'pack') return [1, 2, 5, 10, 20];
  // kg includes 250g, 500g, and 1kg through 10kg
  return [0.25, 0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
};

export const formatQuickPackButtonLabel = (amount: number, unitType: DemandUnitType): string => {
  if (unitType === 'kg') {
    if (amount > 0 && amount < 1) {
      return `+${Math.round(amount * 1000)}g`;
    }
    return `+${formatPackNum(amount)}kg`;
  }
  return `+${formatPackNum(amount)}`;
};

export const formatQuickPackCompactLabel = (amount: number, unitType: DemandUnitType): string => {
  if (unitType === 'kg') {
    if (amount > 0 && amount < 1) {
      return `${Math.round(amount * 1000)}g`;
    }
    return `${formatPackNum(amount)}kg`;
  }
  return `${formatPackNum(amount)} ${unitType === 'pcs' ? 'pc' : unitType}`;
};

export const formatDemandInputToken = (amount: number, unitType: DemandUnitType = 'kg'): string => {
  if (unitType === 'kg' && amount > 0 && amount < 1) {
    return `${Math.round(amount * 1000)}g`;
  }
  return formatPackNum(amount);
};

export const formatDemandPackLabel = (amount: number, unitType: DemandUnitType = 'kg'): string => {
  if (unitType === 'kg' && amount > 0 && amount < 1) {
    return `${Math.round(amount * 1000)} g`;
  }
  return `${formatPackNum(amount)} ${unitType}`;
};

export const formatDemandTotalLabel = (totalQty: number, unitType: DemandUnitType = 'kg'): string => {
  if (unitType === 'kg' && totalQty > 0 && totalQty < 1) {
    return `${Math.round(totalQty * 1000)} g`;
  }
  return `${formatPackNum(totalQty)} ${unitType}`;
};

export const parseDemandPacksInput = (raw: string, unitType: DemandUnitType = 'kg'): number[] => {
  const normalized = raw.replace(/(\d+(?:\.\d+)?)\s*(grams?|gms?|g|kgs?|kg)\b/gi, '$1$2');
  return normalized
    .split(/[,\s]+/)
    .map((part) => {
      const token = part.trim().toLowerCase();
      if (!token) return NaN;
      if (unitType === 'kg') {
        const gramMatch = token.match(/^(\d+(?:\.\d+)?)(?:g|gm|gms|gram|grams)$/);
        if (gramMatch) {
          return Number((parseFloat(gramMatch[1]) / 1000).toFixed(3));
        }
        const kgMatch = token.match(/^(\d+(?:\.\d+)?)(?:kg|kgs)$/);
        if (kgMatch) {
          return parseFloat(kgMatch[1]);
        }
      }
      return parseFloat(token);
    })
    .filter((num) => Number.isFinite(num) && num > 0 && num <= 10000);
};
