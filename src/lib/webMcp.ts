import { Product, SystemSettings } from '../types';

interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args?: Record<string, unknown>) => Promise<unknown> | unknown;
}

interface NavigatorModelContext {
  provideContext?: (context: { tools: WebMcpToolDefinition[] }) => void;
  registerTool?: (tool: WebMcpToolDefinition) => void;
}

interface StoreSnapshotReader {
  getProducts: () => Product[];
  getSettings: () => SystemSettings;
}

let isWebMcpRegistered = false;

export function registerDogarWebMcp(reader: StoreSnapshotReader): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (isWebMcpRegistered) return;

  const tools: WebMcpToolDefinition[] = [
    {
      name: 'search_vegetables',
      description: 'Search active vegetables, fruits, herbs, and spices with today PKR rates from Dogar Sabzi Lahore.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Vegetable or fruit name in English or Roman Urdu (e.g. Aloo, Tomato, Pyaz).'
          },
          category: {
            type: 'string',
            description: 'Optional category name such as Vegetables, Fruits, or Spices.'
          },
          limit: {
            type: 'number',
            description: 'Maximum number of matching products to return (default 20).'
          }
        }
      },
      execute: (args = {}) => {
        const q = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
        const cat = typeof args.category === 'string' ? args.category.trim().toLowerCase() : '';
        const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(args.limit, 100) : 20;

        const matches = reader
          .getProducts()
          .filter((p) => {
            if (!p || p.isActive === false) return false;
            const pCat = (p.category || '').toLowerCase();
            if (cat && cat !== 'all' && pCat !== cat) return false;
            if (!q) return true;
            return (
              (p.name || '').toLowerCase().includes(q) ||
              (p.urduName || '').toLowerCase().includes(q) ||
              pCat.includes(q)
            );
          })
          .slice(0, limit)
          .map((p) => ({
            id: p.id,
            name: p.name,
            urduName: p.urduName || '',
            category: p.category,
            pricePkr: p.sellingPrice,
            unit: p.baseUnit,
            inStock: (p.currentStock ?? 0) > 0
          }));

        return {
          store: 'Dogar Sabzi',
          currency: 'PKR',
          count: matches.length,
          items: matches
        };
      }
    },
    {
      name: 'get_daily_rates',
      description: 'Get today daily mandi vegetable and fruit rates in PKR from Dogar Sabzi.',
      inputSchema: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            description: 'Optional category filter (e.g. Vegetables, Fruits, Spices, or All).'
          }
        }
      },
      execute: (args = {}) => {
        const cat = typeof args.category === 'string' ? args.category.trim().toLowerCase() : 'all';
        const items = reader
          .getProducts()
          .filter((p) => {
            if (!p || p.isActive === false) return false;
            if (!cat || cat === 'all') return true;
            return (p.category || '').toLowerCase() === cat;
          })
          .map((p) => ({
            id: p.id,
            name: p.name,
            category: p.category,
            pricePkr: p.sellingPrice,
            unit: p.baseUnit
          }));

        return {
          store: 'Dogar Sabzi',
          market: 'Multan Chungi Sabzi Mandi, Lahore',
          currency: 'PKR',
          totalItems: items.length,
          rates: items
        };
      }
    },
    {
      name: 'get_store_info',
      description: 'Return Dogar Sabzi store contact details, Lahore mandi location, delivery fee, and payment methods.',
      inputSchema: {
        type: 'object',
        properties: {}
      },
      execute: () => {
        const s = reader.getSettings();
        return {
          businessName: s.businessName || 'Dogar Sabzi',
          tagline: s.tagline || 'Multan Chungi Sabzi Mandi',
          address: s.address || 'Multan Chungi Sabzi Mandi, Lahore',
          city: s.city || 'Lahore, Pakistan',
          phone: s.phone || '0321-8823388',
          whatsapp: s.whatsapp || '0321-8823388',
          email: 'info@dogarsabzi.shop',
          currency: s.currency || 'PKR',
          defaultDeliveryFee: s.defaultDeliveryFee ?? 150,
          paymentMethods: [
            'Cash on Delivery',
            `JazzCash (${s.jazzCashNumber || '03008540545'} - ${s.jazzCashAccountTitle || 'Alam Sher'})`,
            `${s.bankName || 'MCB Bank'} (${s.bankAccountNumber || '1166043241000889'} - ${s.bankAccountTitle || 'Alam Sher'})`
          ],
          links: {
            about: 'https://dogarsabzi.shop/about.html',
            contact: 'https://dogarsabzi.shop/contact.html',
            privacy: 'https://dogarsabzi.shop/privacy.html',
            terms: 'https://dogarsabzi.shop/terms.html'
          }
        };
      }
    }
  ];

  try {
    const navWithMcp = navigator as Navigator & { modelContext?: NavigatorModelContext };
    const ctx = navWithMcp.modelContext;
    if (ctx) {
      if (typeof ctx.provideContext === 'function') {
        ctx.provideContext({ tools });
        isWebMcpRegistered = true;
      } else if (typeof ctx.registerTool === 'function') {
        tools.forEach((tool) => ctx.registerTool?.(tool));
        isWebMcpRegistered = true;
      }
    }
    (window as Window & { __dogarWebMcpTools?: WebMcpToolDefinition[] }).__dogarWebMcpTools = tools;
    document.documentElement.dataset.webmcpTools = tools.map((t) => t.name).join(',');
  } catch {
    // Non-critical browser capability check
  }
}
