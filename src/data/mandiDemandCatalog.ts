import { DemandListItem, DemandUnitType, Product } from '../types';
import {
  DEFAULT_PRODUCT_IMAGE,
  isPlaceholderImage,
  resolveProductImage,
  resolveProductFallbackImage
} from '../utils/imageUtils';

export interface MandiCatalogEntry {
  key: string;
  productId?: string;
  name: string;
  urduName: string;
  category: string;
  smartGroup: 'Root' | 'Leafy' | 'Fruit' | 'Vegetable';
  isEssential: boolean;
  image: string;
  imageUrl?: string;
  fallbackImage?: string;
  unitType: DemandUnitType;
  searchAliases: string;
  isCustom?: boolean;
  defaultOrder: number;
}

interface StandardMandiItem {
  key: string;
  matchIds?: string[];
  matchKeywords: string[];
  excludeKeywords?: string[];
  name: string;
  urduName: string;
  smartGroup: 'Root' | 'Leafy' | 'Fruit' | 'Vegetable';
  isEssential: boolean;
  unitType: DemandUnitType;
  image: string;
  aliases: string;
}

const IMG_BASKET = DEFAULT_PRODUCT_IMAGE;
const IMG_TOMATO = '/images/fresh_lahore_tomatoes_1793434098553.jpg';
const IMG_SPINACH = '/images/farm_leafy_spinach_1793434098872.jpg';
const IMG_POTATO_ONION = '/images/fresh_potatoes_onions_1793434099256.jpg';

const DEFAULT_STOCK_IMAGES = new Set([
  IMG_BASKET,
  '/images/fresh_vegetables_basket_1793434096925.jpg',
  IMG_TOMATO,
  IMG_SPINACH,
  IMG_POTATO_ONION
]);

export const isCustomUploadedProductImage = (img?: string): boolean => {
  if (isPlaceholderImage(img)) return false;
  const trimmed = img!.trim();
  return !DEFAULT_STOCK_IMAGES.has(trimmed);
};

/**
 * Complete Pakistani Sabzi Mandi Procurement Catalog (45+ daily & seasonal items).
 * Merges seamlessly with live Firestore products while ensuring clean English + Urdu names,
 * bilingual search aliases (English, Roman Urdu, Urdu script), and accurate Mandi units (kg/pcs).
 */
export const STANDARD_MANDI_CATALOG: StandardMandiItem[] = [
  // Daily Top Essentials (matching Mandi Demand Order Sheet order)
  {
    key: 'mandi-potato',
    matchIds: ['prod-aloo'],
    matchKeywords: ['aloo', 'potato'],
    excludeKeywords: ['bukhara', 'bokhara', 'sweet potato', 'shakarkandi'],
    name: 'Potato',
    urduName: 'آلو',
    smartGroup: 'Root',
    isEssential: true,
    unitType: 'kg',
    image: IMG_POTATO_ONION,
    aliases: 'aloo aalu potato potatoes آلو'
  },
  {
    key: 'mandi-onion',
    matchIds: ['prod-pyaz'],
    matchKeywords: ['pyaz', 'onion'],
    excludeKeywords: ['hara pyaz', 'spring onion', 'green onion', 'sabz pyaz'],
    name: 'Onion',
    urduName: 'پیاز',
    smartGroup: 'Root',
    isEssential: true,
    unitType: 'kg',
    image: IMG_POTATO_ONION,
    aliases: 'pyaz piyaz onion onions پیاز'
  },
  {
    key: 'mandi-tomato',
    matchIds: ['prod-tamatar'],
    matchKeywords: ['tamatar', 'tomato'],
    name: 'Tomato',
    urduName: 'ٹماٹر',
    smartGroup: 'Vegetable',
    isEssential: true,
    unitType: 'kg',
    image: IMG_TOMATO,
    aliases: 'tamatar tomato tomatoes ٹماٹر'
  },
  {
    key: 'mandi-ginger',
    matchIds: ['prod-adrak'],
    matchKeywords: ['adrak', 'ginger'],
    name: 'Ginger',
    urduName: 'ادرک',
    smartGroup: 'Root',
    isEssential: true,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'adrak ginger thai chinese ادرک'
  },
  {
    key: 'mandi-garlic',
    matchIds: ['prod-lehsan'],
    matchKeywords: ['lehsan', 'garlic'],
    name: 'Garlic',
    urduName: 'لہسن',
    smartGroup: 'Root',
    isEssential: true,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'lehsan lahsan garlic desi cheeni لہسن'
  },
  {
    key: 'mandi-green-chilli',
    matchIds: ['prod-hari-mirch'],
    matchKeywords: ['hari mirch', 'green chilli', 'sabz mirch', 'barik mirch', 'moti mirch', 'pakora mirch'],
    excludeKeywords: ['shimla', 'lal', 'red'],
    name: 'Green Chilli',
    urduName: 'ہری مرچ',
    smartGroup: 'Vegetable',
    isEssential: true,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'hari mirch sabz mirch green chilli chili mirchi ہری مرچ سبز مرچ'
  },
  {
    key: 'mandi-lemon',
    matchIds: ['prod-limu'],
    matchKeywords: ['limu', 'lemon', 'lemo', 'neebu'],
    name: 'Lemon',
    urduName: 'لیموں',
    smartGroup: 'Vegetable',
    isEssential: true,
    unitType: 'pcs',
    image: IMG_BASKET,
    aliases: 'limu lemo lemon nimbu لیموں'
  },
  {
    key: 'mandi-cabbage',
    matchIds: ['prod-band-gobhi'],
    matchKeywords: ['band gobhi', 'cabbage'],
    excludeKeywords: ['lal', 'red', 'purple'],
    name: 'Cabbage',
    urduName: 'بند گوبھی',
    smartGroup: 'Leafy',
    isEssential: true,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'band gobhi patta gobhi cabbage بند گوبھی'
  },
  {
    key: 'mandi-cauliflower',
    matchIds: ['prod-phool-gobhi'],
    matchKeywords: ['phool gobhi', 'cauliflower'],
    name: 'Cauliflower',
    urduName: 'پھول گوبھی',
    smartGroup: 'Vegetable',
    isEssential: true,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'phool gobhi gobhi cauliflower پھول گوبھی'
  },
  {
    key: 'mandi-carrot',
    matchIds: ['prod-gajar'],
    matchKeywords: ['gajar', 'carrot'],
    name: 'Carrot',
    urduName: 'گاجر',
    smartGroup: 'Root',
    isEssential: true,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'gajar carrot red carrot گاجر'
  },
  {
    key: 'mandi-spinach',
    matchIds: ['prod-palak'],
    matchKeywords: ['palak', 'spinach'],
    name: 'Spinach',
    urduName: 'پالک',
    smartGroup: 'Leafy',
    isEssential: true,
    unitType: 'kg',
    image: IMG_SPINACH,
    aliases: 'palak spinach saag پالک'
  },
  {
    key: 'mandi-coriander',
    matchIds: ['prod-hara-dhania'],
    matchKeywords: ['dhania', 'coriander'],
    name: 'Fresh Coriander',
    urduName: 'ہرا دھنیا',
    smartGroup: 'Leafy',
    isEssential: true,
    unitType: 'bundle',
    image: IMG_SPINACH,
    aliases: 'hara dhania dhaniya coriander ہرا دھنیا'
  },
  {
    key: 'mandi-mint',
    matchIds: ['prod-pudina'],
    matchKeywords: ['pudina', 'podina', 'mint'],
    name: 'Mint',
    urduName: 'پودینہ',
    smartGroup: 'Leafy',
    isEssential: true,
    unitType: 'bundle',
    image: IMG_SPINACH,
    aliases: 'pudina podina mint پودینہ'
  },
  {
    key: 'mandi-peas',
    matchIds: ['prod-matar'],
    matchKeywords: ['matar', 'peas', 'pea'],
    name: 'Green Peas',
    urduName: 'مٹر',
    smartGroup: 'Vegetable',
    isEssential: true,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'matar mutter peas pea مٹر'
  },
  {
    key: 'mandi-cucumber',
    matchIds: ['prod-kheera'],
    matchKeywords: ['kheera', 'cucumber'],
    name: 'Cucumber',
    urduName: 'کھیرا',
    smartGroup: 'Vegetable',
    isEssential: true,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'kheera khira cucumber کھیرا'
  },
  {
    key: 'mandi-capsicum',
    matchIds: ['prod-shimla-mirch'],
    matchKeywords: ['shimla', 'capsicum', 'bell pepper'],
    name: 'Capsicum',
    urduName: 'شملہ مرچ',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'shimla mirch capsicum bell pepper شملہ مرچ'
  },
  {
    key: 'mandi-okra',
    matchIds: ['prod-bhindi'],
    matchKeywords: ['bhindi', 'okra', 'ladyfinger'],
    name: 'Okra (Ladyfinger)',
    urduName: 'بھنڈی',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'bhindi okra ladyfinger بھنڈی'
  },
  {
    key: 'mandi-bitter-gourd',
    matchIds: ['prod-karela'],
    matchKeywords: ['karela', 'bitter gourd'],
    name: 'Bitter Gourd',
    urduName: 'کریلا',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'karela bitter gourd کریلا'
  },
  {
    key: 'mandi-brinjal',
    matchKeywords: ['baingan', 'brinjal', 'eggplant'],
    name: 'Brinjal (Eggplant)',
    urduName: 'بینگن',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'baingan bengan brinjal eggplant بینگن'
  },
  {
    key: 'mandi-bottle-gourd',
    matchKeywords: ['lamba kaddu', 'lauki', 'bottle gourd', 'ghiya', 'kaddu'],
    excludeKeywords: ['gol', 'halwa', 'petha', 'chappan'],
    name: 'Bottle Gourd',
    urduName: 'کدو / لوکی',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'kaddu ghiya lauki bottle gourd کدو لوکی'
  },
  {
    key: 'mandi-tinda',
    matchKeywords: ['desi tinda', 'tinda', 'tinday', 'apple gourd'],
    name: 'Apple Gourd (Tinda)',
    urduName: 'ٹینڈا',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'tinda desi tinda apple gourd ٹینڈا'
  },
  {
    key: 'mandi-tori',
    matchKeywords: ['tori', 'turai', 'ridge gourd'],
    name: 'Ridge Gourd (Tori)',
    urduName: 'توری',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'tori turai kali tori ridge gourd توری'
  },
  {
    key: 'mandi-turnip',
    matchKeywords: ['shaljam', 'shalgam', 'turnip', 'gonglu'],
    name: 'Turnip',
    urduName: 'شلجم',
    smartGroup: 'Root',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'shaljam shalgam gonglu turnip شلجم'
  },
  {
    key: 'mandi-radish',
    matchKeywords: ['mooli', 'radish'],
    excludeKeywords: ['lal mooli', 'red radish'],
    name: 'Radish',
    urduName: 'مولی',
    smartGroup: 'Root',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'mooli muli radish مولی'
  },
  {
    key: 'mandi-fenugreek',
    matchKeywords: ['methi', 'fenugreek'],
    name: 'Fenugreek (Methi)',
    urduName: 'میتھی',
    smartGroup: 'Leafy',
    isEssential: false,
    unitType: 'kg',
    image: IMG_SPINACH,
    aliases: 'methi fenugreek میتھی'
  },
  {
    key: 'mandi-saag',
    matchKeywords: ['saag', 'sarson', 'mustard greens'],
    name: 'Mustard Greens (Saag)',
    urduName: 'سرسوں کا ساگ',
    smartGroup: 'Leafy',
    isEssential: false,
    unitType: 'kg',
    image: IMG_SPINACH,
    aliases: 'saag sarson mustard greens ساگ سرسوں'
  },
  {
    key: 'mandi-spring-onion',
    matchKeywords: ['hara pyaz', 'spring onion', 'green onion'],
    name: 'Spring Onion',
    urduName: 'ہرا پیاز',
    smartGroup: 'Leafy',
    isEssential: false,
    unitType: 'kg',
    image: IMG_SPINACH,
    aliases: 'hara pyaz spring onion green onion ہرا پیاز'
  },
  {
    key: 'mandi-arvi',
    matchKeywords: ['arvi', 'taro'],
    name: 'Taro Root (Arvi)',
    urduName: 'اروی',
    smartGroup: 'Root',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'arvi arbi taro root اروی'
  },
  {
    key: 'mandi-beetroot',
    matchKeywords: ['chukandar', 'beetroot', 'beet'],
    name: 'Beetroot',
    urduName: 'چقندر',
    smartGroup: 'Root',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'chukandar chukander beetroot beet چقندر'
  },
  {
    key: 'mandi-green-beans',
    matchKeywords: ['phaliyan', 'french beans', 'green beans', 'lobia'],
    name: 'Green Beans',
    urduName: 'پھلیاں / لوبیا',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'phaliyan green beans french beans lobia پھلیاں لوبیا'
  },
  {
    key: 'mandi-maru',
    matchKeywords: ['maru', 'zucchini', 'marrow'],
    name: 'Zucchini (Maru)',
    urduName: 'مارو کدو',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'maru maaro zucchini marrow squash مارو'
  },
  {
    key: 'mandi-pumpkin',
    matchKeywords: ['petha', 'pumpkin', 'halwa kaddu'],
    name: 'Pumpkin (Petha)',
    urduName: 'پیٹھا کدو',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'petha halwa kaddu pumpkin پیٹھا'
  },
  {
    key: 'mandi-red-chilli',
    matchKeywords: ['lal mirch', 'red chilli'],
    excludeKeywords: ['shimla'],
    name: 'Fresh Red Chilli',
    urduName: 'لال مرچ',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_TOMATO,
    aliases: 'lal mirch red chilli chili لال مرچ'
  },
  {
    key: 'mandi-sweet-potato',
    matchKeywords: ['shakarkandi', 'sweet potato'],
    name: 'Sweet Potato',
    urduName: 'شکر قندی',
    smartGroup: 'Root',
    isEssential: false,
    unitType: 'kg',
    image: IMG_POTATO_ONION,
    aliases: 'shakarkandi shakar qandi sweet potato شکر قندی'
  },
  {
    key: 'mandi-turmeric',
    matchIds: ['prod-haldi'],
    matchKeywords: ['haldi', 'turmeric'],
    name: 'Raw Turmeric',
    urduName: 'کچی ہلدی',
    smartGroup: 'Root',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'kachi haldi haldi turmeric کچی ہلدی'
  },
  {
    key: 'mandi-lettuce',
    matchKeywords: ['lettuce', 'iceberg', 'salad patta'],
    name: 'Iceberg Lettuce',
    urduName: 'سلاد پتہ',
    smartGroup: 'Leafy',
    isEssential: false,
    unitType: 'pcs',
    image: IMG_SPINACH,
    aliases: 'salad patta iceberg lettuce سلاد پتہ'
  },
  {
    key: 'mandi-corn',
    matchKeywords: ['corn', 'bhutta', 'challi'],
    name: 'Sweet Corn',
    urduName: 'چھلی / بھٹہ',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'pcs',
    image: IMG_BASKET,
    aliases: 'sweet corn challi bhutta چھلی بھٹہ'
  },
  {
    key: 'mandi-broccoli',
    matchKeywords: ['broccoli'],
    name: 'Broccoli',
    urduName: 'بروکلی',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_SPINACH,
    aliases: 'broccoli بروکلی'
  },
  {
    key: 'mandi-mongray',
    matchKeywords: ['mongray', 'mungre', 'mogri'],
    name: 'Radish Pods (Mongray)',
    urduName: 'مونگرے',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'mongray mungre mogri radish pods مونگرے'
  },
  {
    key: 'mandi-chappan-kaddu',
    matchKeywords: ['chappan kaddu', 'squash'],
    name: 'Chappan Kaddu',
    urduName: 'چپن کدو',
    smartGroup: 'Vegetable',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'chappan kaddu squash چپن کدو'
  },
  // Fruits
  {
    key: 'mandi-apple',
    matchIds: ['prod-fruit-seb'],
    matchKeywords: ['seb', 'apple'],
    name: 'Apple',
    urduName: 'سیب',
    smartGroup: 'Fruit',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'seb apple kala kulu سیب'
  },
  {
    key: 'mandi-banana',
    matchIds: ['prod-fruit-kela'],
    matchKeywords: ['kela', 'banana'],
    name: 'Banana',
    urduName: 'کیلا',
    smartGroup: 'Fruit',
    isEssential: false,
    unitType: 'dozen',
    image: IMG_BASKET,
    aliases: 'kela banana کیلا'
  },
  {
    key: 'mandi-kinnow',
    matchIds: ['prod-fruit-kino'],
    matchKeywords: ['kino', 'kinnow', 'orange'],
    name: 'Kinnow (Orange)',
    urduName: 'کینو',
    smartGroup: 'Fruit',
    isEssential: false,
    unitType: 'dozen',
    image: IMG_BASKET,
    aliases: 'kino kinnow orange کینو'
  },
  {
    key: 'mandi-guava',
    matchIds: ['prod-fruit-amrood'],
    matchKeywords: ['amrood', 'guava'],
    name: 'Guava',
    urduName: 'امرود',
    smartGroup: 'Fruit',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'amrood guava امرود'
  },
  {
    key: 'mandi-pomegranate',
    matchIds: ['prod-fruit-anaar'],
    matchKeywords: ['anaar', 'anar', 'pomegranate'],
    name: 'Pomegranate',
    urduName: 'انار',
    smartGroup: 'Fruit',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'anaar anar kandhari pomegranate انار'
  },
  {
    key: 'mandi-grapes',
    matchIds: ['prod-fruit-angoor'],
    matchKeywords: ['angoor', 'grapes'],
    name: 'Grapes',
    urduName: 'انگور',
    smartGroup: 'Fruit',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'angoor grapes sundarkhani انگور'
  },
  {
    key: 'mandi-melon',
    matchIds: ['prod-fruit-kharbooza'],
    matchKeywords: ['kharbooza', 'melon'],
    name: 'Sweet Melon',
    urduName: 'خربوزہ',
    smartGroup: 'Fruit',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'kharbooza kharbuza sweet melon خربوزہ'
  },
  {
    key: 'mandi-papaya',
    matchIds: ['prod-fruit-papita'],
    matchKeywords: ['papita', 'papaya'],
    name: 'Papaya',
    urduName: 'پپیتا',
    smartGroup: 'Fruit',
    isEssential: false,
    unitType: 'kg',
    image: IMG_BASKET,
    aliases: 'papita papaya پپیتا'
  }
];

const mapBaseUnitToDemandUnit = (baseUnit?: string): DemandUnitType => {
  const u = (baseUnit || 'KG').toLowerCase();
  if (u === 'piece' || u === 'pcs') return 'pcs';
  if (u === 'dozen') return 'dozen';
  if (u === 'bundle') return 'bundle';
  if (u === 'pack') return 'pack';
  return 'kg';
};

const inferSmartGroupFromProduct = (p: Product): 'Root' | 'Leafy' | 'Fruit' | 'Vegetable' => {
  const cat = (p.category || '').toLowerCase();
  const txt = `${p.name} ${p.urduName || ''}`.toLowerCase();
  if (cat.includes('fruit')) return 'Fruit';
  if (/aloo|potato|pyaz|onion|gajar|carrot|mooli|radish|shaljam|turnip|adrak|ginger|lehsan|garlic|arvi|chukandar|beet|haldi|turmeric/.test(txt)) {
    return 'Root';
  }
  if (/palak|spinach|dhania|coriander|pudina|mint|methi|saag|salad|lettuce|band gobhi|cabbage|hara pyaz/.test(txt)) {
    return 'Leafy';
  }
  return 'Vegetable';
};

/**
 * Builds the complete unified Mandi Demand Selector Catalog:
 * 1) Standard 48+ Pakistani Mandi vegetables/herbs/fruits enriched with any matching live Firestore product photo/ID
 * 2) Remaining non-meat active Firestore products added dynamically by the admin
 * 3) Any legacy custom items already inside activeDemandItems
 */
export function buildMandiDemandCatalog(
  products: Product[],
  existingItems: DemandListItem[] = []
): MandiCatalogEntry[] {
  const activeProducts = products.filter((p) => p.isActive !== false);
  const matchedProductIds = new Set<string>();
  const catalog: MandiCatalogEntry[] = [];

  STANDARD_MANDI_CATALOG.forEach((std, idx) => {
    const candidates = activeProducts
      .map((p) => {
        const hay = `${p.name} ${p.urduName || ''}`.toLowerCase();
        if (std.excludeKeywords?.some((ex) => hay.includes(ex))) {
          return null;
        }
        const idMatch = Boolean(std.matchIds?.includes(p.id));
        const kwIndex = std.matchKeywords.findIndex((kw) => hay.includes(kw));
        if (!idMatch && kwIndex === -1) return null;

        let score = 0;
        if (isCustomUploadedProductImage(p.imageUrl) || isCustomUploadedProductImage(p.uploadedImage) || isCustomUploadedProductImage(p.image)) score += 200;
        if (idMatch) score += 120;
        if (kwIndex === 0) score += 60;
        else if (kwIndex > 0) score += 30;
        // Slightly prefer unmatched products so duplicates don't collapse two entries
        if (!matchedProductIds.has(p.id)) score += 10;
        return { p, score };
      })
      .filter((entry): entry is { p: Product; score: number } => entry !== null)
      .sort((a, b) => b.score - a.score);

    const matchedProd = candidates[0]?.p;

    if (matchedProd) {
      matchedProductIds.add(matchedProd.id);
    }

    const matchedLink = matchedProd?.imageUrl?.trim() || undefined;
    const matchedBackup = matchedProd ? resolveProductFallbackImage(matchedProd) : undefined;
    const matchedPrimary = matchedProd ? resolveProductImage(matchedProd) : std.image;

    catalog.push({
      key: matchedProd ? matchedProd.id : std.key,
      productId: matchedProd?.id,
      name: std.name,
      urduName: matchedProd?.urduName || std.urduName,
      category: std.smartGroup === 'Fruit' ? 'Fruits' : 'Vegetables',
      smartGroup: std.smartGroup,
      isEssential: std.isEssential,
      image: matchedPrimary,
      imageUrl: matchedLink,
      fallbackImage: matchedBackup,
      unitType: std.key === 'mandi-lemon' ? 'pcs' : matchedProd ? mapBaseUnitToDemandUnit(matchedProd.baseUnit) : std.unitType,
      searchAliases: `${std.name} ${std.urduName} ${std.aliases} ${matchedProd?.name || ''}`.toLowerCase(),
      isCustom: false,
      defaultOrder: idx + 1
    });
  });

  // Append any extra non-meat active catalog items created by the user
  let extraOrder = catalog.length + 1;
  activeProducts.forEach((p) => {
    if (matchedProductIds.has(p.id)) return;
    if ((p.category || '').toLowerCase().includes('meat')) return;

    const cleanName = p.name.includes('(') ? p.name.split('(')[0].trim() : p.name;
    const urduMatch = p.urduName || (p.name.match(/\(([^)]+)\)/)?.[1] ?? '');
    const smartGroup = inferSmartGroupFromProduct(p);

    catalog.push({
      key: p.id,
      productId: p.id,
      name: cleanName,
      urduName: urduMatch,
      category: p.category || 'Vegetables',
      smartGroup,
      isEssential: false,
      image: resolveProductImage(p) || IMG_BASKET,
      imageUrl: p.imageUrl?.trim() || undefined,
      fallbackImage: resolveProductFallbackImage(p),
      unitType: mapBaseUnitToDemandUnit(p.baseUnit),
      searchAliases: `${p.name} ${cleanName} ${urduMatch} ${p.category || ''}`.toLowerCase(),
      isCustom: false,
      defaultOrder: extraOrder++
    });
  });

  // Preserve any custom demand list entries not in catalog
  existingItems.forEach((it) => {
    const alreadyExists = catalog.some(
      (c) => c.key === it.id || (it.productId && c.productId === it.productId)
    );
    if (!alreadyExists) {
      catalog.push({
        key: it.id,
        productId: it.productId,
        name: it.name,
        urduName: it.urduName || '',
        category: it.category || 'Vegetables',
        smartGroup: 'Vegetable',
        isEssential: false,
        image: resolveProductImage(it) || IMG_BASKET,
        imageUrl: it.imageUrl?.trim() || undefined,
        fallbackImage: it.fallbackImage || it.image,
        unitType: it.unitType || 'kg',
        searchAliases: `${it.name} ${it.urduName || ''} ${it.category || ''}`.toLowerCase(),
        isCustom: true,
        defaultOrder: extraOrder++
      });
    }
  });

  return catalog;
}
