import { DemandListItem, DemandUnitType } from '../types';

export const EXTRA_DANA_PRESETS: readonly number[] = [50, 60, 80];

export const formatPackNum = (n: number): string =>
  Number.isInteger(n) ? String(n) : String(Number(n.toFixed(3)));

export const getQuickPackOptions = (unitType: DemandUnitType): number[] => {
  if (unitType === 'pcs') return [1, 2, 5, 10, 12];
  if (unitType === 'dana') return [1, 5, 10, 20, 50, 60, 80, 100];
  if (unitType === 'dozen') return [1, 2, 3, 5, 10];
  if (unitType === 'bundle') return [1, 2, 5, 10, 20];
  if (unitType === 'pack') return [1, 2, 5, 10, 20];
  // kg includes 1g, 250g, 500g, and 1kg through 10kg
  return [0.001, 0.25, 0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
};

export const formatDemandUnitDisplay = (unitType: DemandUnitType): string => {
  if (unitType === 'dana') return 'دانہ';
  return unitType;
};

export const formatQuickPackButtonLabel = (amount: number, unitType: DemandUnitType): string => {
  if (unitType === 'kg') {
    if (amount > 0 && amount < 1) {
      return `+${Math.round(amount * 1000)}g`;
    }
    return `+${formatPackNum(amount)}kg`;
  }
  if (unitType === 'dana') {
    return `+${formatPackNum(amount)} دانہ`;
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
  if (unitType === 'dana') {
    return `${formatPackNum(amount)} دانہ`;
  }
  return `${formatPackNum(amount)} ${unitType === 'pcs' ? 'pc' : unitType}`;
};

export const formatDemandInputToken = (
  amount: number,
  unitType: DemandUnitType = 'kg',
  defaultUnit?: DemandUnitType
): string => {
  const effectiveDefault = defaultUnit ?? unitType;
  if (unitType === 'kg') {
    if (amount > 0 && amount < 1) {
      return `${Math.round(amount * 1000)}g`;
    }
    return effectiveDefault === 'kg' ? formatPackNum(amount) : `${formatPackNum(amount)}kg`;
  }
  if (unitType !== effectiveDefault) {
    return `${formatPackNum(amount)}${unitType}`;
  }
  return formatPackNum(amount);
};

export const formatDemandPackLabel = (amount: number, unitType: DemandUnitType = 'kg'): string => {
  if (unitType === 'kg' && amount > 0 && amount < 1) {
    return `${Math.round(amount * 1000)} g`;
  }
  if (unitType === 'dana') {
    return `${formatPackNum(amount)} دانہ`;
  }
  return `${formatPackNum(amount)} ${unitType}`;
};

export const formatDemandTotalLabel = (totalQty: number, unitType: DemandUnitType = 'kg'): string => {
  if (unitType === 'kg' && totalQty > 0 && totalQty < 1) {
    return `${Math.round(totalQty * 1000)} g`;
  }
  if (unitType === 'dana') {
    return `${formatPackNum(totalQty)} دانہ`;
  }
  return `${formatPackNum(totalQty)} ${unitType}`;
};

export const getPackUnitAt = (
  packs: number[],
  unitType: DemandUnitType,
  packUnits: DemandUnitType[] | undefined,
  idx: number
): DemandUnitType => {
  if (packUnits && packUnits.length === packs.length && packUnits[idx]) {
    return packUnits[idx];
  }
  return unitType || 'kg';
};

export const resolveNormalizedPackUnits = (
  baseUnit: DemandUnitType,
  packUnits: DemandUnitType[] | undefined,
  count: number
): DemandUnitType[] | undefined => {
  if (!packUnits || packUnits.length !== count || count === 0) return undefined;
  const allSame = packUnits.every((u) => u === baseUnit);
  return allSame ? undefined : packUnits;
};

export const computeDemandItemBreakdown = (
  packs: number[] | undefined,
  unitType: DemandUnitType = 'kg',
  packUnits?: DemandUnitType[],
  fallbackTotalQty?: number
): {
  totalKg: number;
  totalOther: number;
  unitTotals: Array<{ unit: DemandUnitType; qty: number }>;
} => {
  const safePacks = packs || [];
  if (safePacks.length === 0) {
    const qty = Number((fallbackTotalQty || 0).toFixed(3));
    if (qty <= 0) return { totalKg: 0, totalOther: 0, unitTotals: [] };
    return {
      totalKg: unitType === 'kg' ? qty : 0,
      totalOther: unitType === 'kg' ? 0 : Number(qty.toFixed(2)),
      unitTotals: [{ unit: unitType, qty }]
    };
  }

  const map = new Map<DemandUnitType, number>();
  let totalKg = 0;
  let totalOther = 0;

  safePacks.forEach((val, idx) => {
    const u = getPackUnitAt(safePacks, unitType, packUnits, idx);
    map.set(u, (map.get(u) || 0) + val);
    if (u === 'kg') totalKg += val;
    else totalOther += val;
  });

  const unitTotals = Array.from(map.entries()).map(([unit, qty]) => ({
    unit,
    qty: Number(qty.toFixed(unit === 'kg' ? 3 : 2))
  }));

  return {
    totalKg: Number(totalKg.toFixed(3)),
    totalOther: Number(totalOther.toFixed(2)),
    unitTotals
  };
};

export const formatDemandItemTotalLabel = (
  item: Pick<DemandListItem, 'packs' | 'unitType' | 'packUnits' | 'totalQty'>
): string => {
  const { unitTotals } = computeDemandItemBreakdown(
    item.packs,
    item.unitType || 'kg',
    item.packUnits,
    item.totalQty
  );
  if (unitTotals.length === 0) {
    return formatDemandTotalLabel(0, item.unitType || 'kg');
  }
  return unitTotals.map((entry) => formatDemandTotalLabel(entry.qty, entry.unit)).join(' + ');
};

export const formatDemandItemPacksInput = (
  packs: number[],
  unitType: DemandUnitType = 'kg',
  packUnits?: DemandUnitType[]
): string => {
  return packs
    .map((p, idx) => {
      const u = getPackUnitAt(packs, unitType, packUnits, idx);
      return formatDemandInputToken(p, u, unitType);
    })
    .join(', ');
};

export const parseDemandPackEntriesInput = (
  raw: string,
  defaultUnit: DemandUnitType = 'kg'
): { packs: number[]; packUnits: DemandUnitType[] } => {
  const normalized = raw.replace(
    /(\d+(?:\.\d+)?)\s*(grams?|gms?|g|kgs?|kg|dana|danay|دانہ|دانا|pcs?|pc|pieces?|bundle|bundles?|dozen|doz|pack|packs?)\b/gi,
    '$1$2'
  );
  // Also glue Urdu word directly after number even without \b boundary
  const urduNormalized = normalized.replace(/(\d+(?:\.\d+)?)\s*(دانہ|دانا)/g, '$1$2');

  const packs: number[] = [];
  const packUnits: DemandUnitType[] = [];

  urduNormalized.split(/[,\s]+/).forEach((part) => {
    const token = part.trim().toLowerCase();
    if (!token) return;

    const danaMatch = token.match(/^(\d+(?:\.\d+)?)(?:dana|danay|دانہ|دانا)$/);
    if (danaMatch) {
      const num = parseFloat(danaMatch[1]);
      if (Number.isFinite(num) && num > 0 && num <= 10000) {
        packs.push(num);
        packUnits.push('dana');
      }
      return;
    }

    const gramMatch = token.match(/^(\d+(?:\.\d+)?)(?:g|gm|gms|gram|grams)$/);
    if (gramMatch) {
      const num = Number((parseFloat(gramMatch[1]) / 1000).toFixed(3));
      if (Number.isFinite(num) && num > 0 && num <= 10000) {
        packs.push(num);
        packUnits.push('kg');
      }
      return;
    }

    const kgMatch = token.match(/^(\d+(?:\.\d+)?)(?:kg|kgs)$/);
    if (kgMatch) {
      const num = parseFloat(kgMatch[1]);
      if (Number.isFinite(num) && num > 0 && num <= 10000) {
        packs.push(num);
        packUnits.push('kg');
      }
      return;
    }

    const pcsMatch = token.match(/^(\d+(?:\.\d+)?)(?:pc|pcs|piece|pieces)$/);
    if (pcsMatch) {
      const num = parseFloat(pcsMatch[1]);
      if (Number.isFinite(num) && num > 0 && num <= 10000) {
        packs.push(num);
        packUnits.push('pcs');
      }
      return;
    }

    const bundleMatch = token.match(/^(\d+(?:\.\d+)?)(?:bundle|bundles)$/);
    if (bundleMatch) {
      const num = parseFloat(bundleMatch[1]);
      if (Number.isFinite(num) && num > 0 && num <= 10000) {
        packs.push(num);
        packUnits.push('bundle');
      }
      return;
    }

    const dozenMatch = token.match(/^(\d+(?:\.\d+)?)(?:dozen|doz)$/);
    if (dozenMatch) {
      const num = parseFloat(dozenMatch[1]);
      if (Number.isFinite(num) && num > 0 && num <= 10000) {
        packs.push(num);
        packUnits.push('dozen');
      }
      return;
    }

    const packMatch = token.match(/^(\d+(?:\.\d+)?)(?:pack|packs)$/);
    if (packMatch) {
      const num = parseFloat(packMatch[1]);
      if (Number.isFinite(num) && num > 0 && num <= 10000) {
        packs.push(num);
        packUnits.push('pack');
      }
      return;
    }

    const plain = parseFloat(token);
    if (Number.isFinite(plain) && plain > 0 && plain <= 10000) {
      packs.push(plain);
      packUnits.push(defaultUnit);
    }
  });

  return { packs, packUnits };
};

export const parseDemandPacksInput = (raw: string, unitType: DemandUnitType = 'kg'): number[] => {
  return parseDemandPackEntriesInput(raw, unitType).packs;
};
