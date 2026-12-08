import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'freshqoot_database.json');
const SEED_FILE = path.join(DATA_DIR, 'default_seed.json');
const FIRESTORE_USAGE_FILE = path.join(DATA_DIR, 'firestore_usage.json');

const FIRESTORE_FREE_TIER_LIMITS = {
  readsPerDay: 50_000,
  writesPerDay: 20_000,
  deletesPerDay: 20_000,
  storageBytesLimit: 1024 * 1024 * 1024
};

app.use(express.json({ limit: '20mb' }));

// Ensure persistent storage directory and file exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function getQuotaDayKey(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value || '2026';
    const m = parts.find((p) => p.type === 'month')?.value || '01';
    const d = parts.find((p) => p.type === 'day')?.value || '01';
    return `${y}-${m}-${d}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

interface DeviceUsageRecord {
  deviceId: string;
  deviceLabel?: string;
  reads: number;
  writes: number;
  deletes: number;
  cacheHits: number;
  quotaExceededAt: string | null;
  lastUpdatedAt: string;
  byCollection: Record<string, { reads: number; writes: number; deletes: number }>;
}

interface UsageStore {
  days: Record<string, { devices: Record<string, DeviceUsageRecord> }>;
}

function loadUsageStore(): UsageStore {
  try {
    if (fs.existsSync(FIRESTORE_USAGE_FILE)) {
      const raw = fs.readFileSync(FIRESTORE_USAGE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.days === 'object' && parsed.days !== null) {
        return parsed as UsageStore;
      }
    }
  } catch (err) {
    console.warn('Could not read firestore_usage.json, initializing fresh:', err);
  }
  return { days: {} };
}

function saveUsageStore(store: UsageStore) {
  try {
    // Keep only the most recent 10 days so the file stays tiny
    const dayKeys = Object.keys(store.days).sort();
    if (dayKeys.length > 10) {
      dayKeys.slice(0, dayKeys.length - 10).forEach((oldKey) => {
        delete store.days[oldKey];
      });
    }
    fs.writeFileSync(FIRESTORE_USAGE_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Failed writing firestore_usage.json:', err);
  }
}

function computeExactQuotaPct(used: number, limit: number): { pct: number; label: string } {
  if (!Number.isFinite(used) || used <= 0 || !Number.isFinite(limit) || limit <= 0) {
    return { pct: 0, label: '0%' };
  }
  const rawPct = Math.min(100, (used / limit) * 100);
  if (rawPct >= 100) return { pct: 100, label: '100%' };
  if (rawPct < 0.01) {
    const p4 = Number(rawPct.toFixed(4));
    return { pct: p4, label: `${rawPct.toFixed(3)}%` };
  }
  const p2 = Number(rawPct.toFixed(2));
  return { pct: p2, label: `${p2}%` };
}

function aggregateDayUsage(store: UsageStore, dayKey: string) {
  const dayBucket = store.days[dayKey] || { devices: {} };
  const devicesList = Object.values(dayBucket.devices || {});
  const byCollection: Record<string, { reads: number; writes: number; deletes: number }> = {};

  let reads = 0;
  let writes = 0;
  let deletes = 0;
  let cacheHits = 0;
  let quotaExceededAt: string | null = null;
  let lastUpdatedAt = new Date().toISOString();

  for (const dev of devicesList) {
    reads += Number(dev.reads) || 0;
    writes += Number(dev.writes) || 0;
    deletes += Number(dev.deletes) || 0;
    cacheHits += Number(dev.cacheHits) || 0;
    if (dev.quotaExceededAt && (!quotaExceededAt || dev.quotaExceededAt < quotaExceededAt)) {
      quotaExceededAt = dev.quotaExceededAt;
    }
    if (dev.lastUpdatedAt && dev.lastUpdatedAt > lastUpdatedAt) {
      lastUpdatedAt = dev.lastUpdatedAt;
    }
    const devCols = dev.byCollection || {};
    for (const [col, stats] of Object.entries(devCols)) {
      if (!byCollection[col]) {
        byCollection[col] = { reads: 0, writes: 0, deletes: 0 };
      }
      byCollection[col].reads += Number(stats?.reads) || 0;
      byCollection[col].writes += Number(stats?.writes) || 0;
      byCollection[col].deletes += Number(stats?.deletes) || 0;
    }
  }

  const readsPct = computeExactQuotaPct(reads, FIRESTORE_FREE_TIER_LIMITS.readsPerDay);
  const writesPct = computeExactQuotaPct(writes, FIRESTORE_FREE_TIER_LIMITS.writesPerDay);
  const deletesPct = computeExactQuotaPct(deletes, FIRESTORE_FREE_TIER_LIMITS.deletesPerDay);
  const overallPctRaw = Math.max(readsPct.pct, writesPct.pct, deletesPct.pct);
  const overallLabel =
    overallPctRaw >= 100
      ? '100%'
      : overallPctRaw <= 0
        ? '0%'
        : overallPctRaw < 0.01
          ? `${overallPctRaw.toFixed(3)}%`
          : `${Number(overallPctRaw.toFixed(2))}%`;

  const devices = devicesList
    .map((d) => ({
      deviceId: d.deviceId,
      deviceLabel: d.deviceLabel || 'Terminal',
      reads: Number(d.reads) || 0,
      writes: Number(d.writes) || 0,
      deletes: Number(d.deletes) || 0,
      cacheHits: Number(d.cacheHits) || 0,
      lastUpdatedAt: d.lastUpdatedAt
    }))
    .sort((a, b) => b.reads + b.writes + b.deletes - (a.reads + a.writes + a.deletes));

  return {
    dayKey,
    reads,
    writes,
    deletes,
    cacheHits,
    quotaExceededAt,
    activeDevicesCount: devicesList.length,
    devices,
    byCollection,
    limits: FIRESTORE_FREE_TIER_LIMITS,
    remaining: {
      reads: Math.max(0, FIRESTORE_FREE_TIER_LIMITS.readsPerDay - reads),
      writes: Math.max(0, FIRESTORE_FREE_TIER_LIMITS.writesPerDay - writes),
      deletes: Math.max(0, FIRESTORE_FREE_TIER_LIMITS.deletesPerDay - deletes)
    },
    percentages: {
      reads: readsPct.pct,
      readsLabel: readsPct.label,
      writes: writesPct.pct,
      writesLabel: writesPct.label,
      deletes: deletesPct.pct,
      deletesLabel: deletesPct.label,
      overall: overallPctRaw,
      overallLabel
    },
    lastUpdatedAt,
    fetchedAt: new Date().toISOString()
  };
}

function getInitialDatabase() {
  if (fs.existsSync(SEED_FILE)) {
    try {
      const seedContent = fs.readFileSync(SEED_FILE, 'utf-8');
      return JSON.parse(seedContent);
    } catch (e) {
      console.error('Failed reading seed file:', e);
    }
  }
  return {
    products: [],
    customers: [],
    suppliers: [],
    orders: [],
    purchases: [],
    expenses: [],
    inventoryMovements: [],
    settings: {
      businessName: 'Dogar Sabzi',
      tagline: 'Multan Chungi Sabzi Mandi',
      phone: '0321-8823388',
      whatsapp: '0321-8823388',
      jazzCashNumber: '03008540545',
      jazzCashAccountTitle: 'Alam Sher',
      easyPaisaNumber: '',
      bankName: 'MCB Bank',
      bankAccountTitle: 'Alam Sher',
      bankAccountNumber: '1166043241000889',
      address: 'Multan Chungi Sabzi Mandi, Lahore',
      city: 'Lahore, Pakistan',
      currency: 'PKR',
      defaultDeliveryFee: 150,
      invoiceFooterMessage: 'Thank you for choosing Dogar Sabzi! Check quality and quantity at your doorstep before payment.'
    },
    currentUser: {
      id: 'usr-1',
      name: 'Alam Sher (Owner)',
      role: 'Admin',
      phone: '0321-8823388'
    },
    lastUpdated: new Date().toISOString()
  };
}

function normalizeLoadedDatabaseSettings(dbData: Record<string, any>) {
  const s = dbData?.settings && typeof dbData.settings === 'object' ? dbData.settings : {};
  const toDogarSabzi = (val?: string) => (val || '').replace(/fresh\s*qoot/gi, 'Dogar Sabzi');
  const needsPhoneFix = !s.phone || s.phone === '03214650552' || s.phone === '0300-1234567';
  const legacyPay = (v?: string) => !v || /dogar\s*sabzi|fresh\s*qoot|03214650552|0321-?8823388/i.test(v);

  dbData.settings = {
    ...s,
    businessName: 'Dogar Sabzi',
    tagline: s.tagline && s.tagline !== 'Tazgi bhi, Aasani bhi!' ? toDogarSabzi(s.tagline) : 'Multan Chungi Sabzi Mandi',
    address: s.address && !/Badami Bagh/i.test(s.address) ? toDogarSabzi(s.address) : 'Multan Chungi Sabzi Mandi, Lahore',
    phone: needsPhoneFix ? '0321-8823388' : s.phone,
    whatsapp: needsPhoneFix ? '0321-8823388' : (s.whatsapp || '0321-8823388'),
    jazzCashNumber: legacyPay(s.jazzCashNumber) ? '03008540545' : toDogarSabzi(s.jazzCashNumber),
    jazzCashAccountTitle: s.jazzCashAccountTitle || 'Alam Sher',
    easyPaisaNumber: legacyPay(s.easyPaisaNumber) ? '' : toDogarSabzi(s.easyPaisaNumber),
    bankName: s.bankName || 'MCB Bank',
    bankAccountTitle: s.bankAccountTitle || 'Alam Sher',
    bankAccountNumber: s.bankAccountNumber || '1166043241000889',
    invoiceFooterMessage:
      toDogarSabzi(s.invoiceFooterMessage) ||
      'Thank you for choosing Dogar Sabzi! Check quality and quantity at your doorstep before payment.'
  };
  return dbData;
}

function loadDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      return normalizeLoadedDatabaseSettings(JSON.parse(data));
    }
  } catch (err) {
    console.error('Error reading db.json, reinitializing:', err);
  }
  const initDb = normalizeLoadedDatabaseSettings(getInitialDatabase());
  fs.writeFileSync(DB_FILE, JSON.stringify(initDb, null, 2), 'utf-8');
  return initDb;
}

function saveDatabase(dbData: Record<string, any>) {
  try {
    dbData.lastUpdated = new Date().toISOString();
    fs.writeFileSync(DB_FILE, JSON.stringify(dbData, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Failed to save to db.json:', err);
    return false;
  }
}

// REST API Endpoints
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Firestore Usage Telemetry Endpoints (0 Firestore quota consumed)
app.get('/api/firestore/usage', (req, res) => {
  const dayKey =
    typeof req.query.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.dayKey)
      ? req.query.dayKey
      : getQuotaDayKey();
  const store = loadUsageStore();
  res.json(aggregateDayUsage(store, dayKey));
});

app.post('/api/firestore/usage/report', (req, res) => {
  try {
    const body = req.body || {};
    const dayKey =
      typeof body.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dayKey)
        ? body.dayKey
        : getQuotaDayKey();
    const deviceId =
      typeof body.deviceId === 'string' && body.deviceId.trim()
        ? body.deviceId.trim().slice(0, 80)
        : 'default-client';

    const store = loadUsageStore();
    if (!store.days[dayKey]) {
      store.days[dayKey] = { devices: {} };
    }

    const prev = store.days[dayKey].devices[deviceId];
    const incomingCols = body.byCollection && typeof body.byCollection === 'object' ? body.byCollection : {};
    const mergedCols: Record<string, { reads: number; writes: number; deletes: number }> = {
      ...(prev?.byCollection || {})
    };
    for (const [col, stats] of Object.entries(incomingCols)) {
      const s = stats as { reads?: number; writes?: number; deletes?: number };
      const existingCol = mergedCols[col] || { reads: 0, writes: 0, deletes: 0 };
      mergedCols[col] = {
        reads: Math.max(existingCol.reads, Number(s?.reads) || 0),
        writes: Math.max(existingCol.writes, Number(s?.writes) || 0),
        deletes: Math.max(existingCol.deletes, Number(s?.deletes) || 0)
      };
    }

    store.days[dayKey].devices[deviceId] = {
      deviceId,
      deviceLabel: typeof body.deviceLabel === 'string' ? body.deviceLabel.slice(0, 80) : prev?.deviceLabel,
      reads: Math.max(prev?.reads || 0, Number(body.reads) || 0),
      writes: Math.max(prev?.writes || 0, Number(body.writes) || 0),
      deletes: Math.max(prev?.deletes || 0, Number(body.deletes) || 0),
      cacheHits: Math.max(prev?.cacheHits || 0, Number(body.cacheHits) || 0),
      quotaExceededAt: body.quotaExceededAt || prev?.quotaExceededAt || null,
      lastUpdatedAt: new Date().toISOString(),
      byCollection: mergedCols
    };

    saveUsageStore(store);
    res.json({ success: true, usage: aggregateDayUsage(store, dayKey) });
  } catch (err) {
    res.status(400).json({ error: 'Invalid usage report payload' });
  }
});

app.post('/api/firestore/usage/reset', (req, res) => {
  try {
    const body = req.body || {};
    const dayKey =
      typeof body.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dayKey)
        ? body.dayKey
        : getQuotaDayKey();
    const deviceId = typeof body.deviceId === 'string' && body.deviceId.trim() ? body.deviceId.trim() : null;
    const store = loadUsageStore();
    if (store.days[dayKey]) {
      if (deviceId) {
        delete store.days[dayKey].devices[deviceId];
      } else {
        delete store.days[dayKey];
      }
      saveUsageStore(store);
    }
    res.json({ success: true, usage: aggregateDayUsage(store, dayKey) });
  } catch {
    res.status(500).json({ error: 'Failed to reset usage telemetry' });
  }
});

app.post('/api/firestore/usage/clear-quota', (req, res) => {
  try {
    const body = req.body || {};
    const dayKey =
      typeof body.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dayKey)
        ? body.dayKey
        : getQuotaDayKey();
    const store = loadUsageStore();
    if (store.days[dayKey]?.devices) {
      Object.values(store.days[dayKey].devices).forEach((dev) => {
        dev.quotaExceededAt = null;
      });
      saveUsageStore(store);
    }
    res.json({ success: true, usage: aggregateDayUsage(store, dayKey) });
  } catch {
    res.status(500).json({ error: 'Failed to clear quota flag' });
  }
});

// Full DB State
app.get('/api/db', (req, res) => {
  const db = loadDatabase();
  res.json(db);
});

// Full DB Save
app.post('/api/db/save', (req, res) => {
  const dbData = req.body;
  if (!dbData || !dbData.products || !dbData.orders) {
    return res.status(400).json({ error: 'Invalid database payload' });
  }
  const ok = saveDatabase(dbData);
  if (ok) {
    res.json({ success: true, timestamp: new Date().toISOString() });
  } else {
    res.status(500).json({ error: 'Failed to write to persistent database' });
  }
});

// Reset to clean initial demo state
app.post('/api/db/reset', (req, res) => {
  const initDb = getInitialDatabase();
  const ok = saveDatabase(initDb);
  if (ok) {
    res.json({ success: true, db: initDb });
  } else {
    res.status(500).json({ error: 'Failed to reset database' });
  }
});

// Clear all old/dummy sales and order data while preserving catalogue & configuration
app.post('/api/db/clear-sales', (req, res) => {
  try {
    const current = loadDatabase();
    current.orders = [];
    if (Array.isArray(current.products)) {
      current.products = current.products.map((p: any) => ({ ...p, soldCount: 0 }));
    }
    if (Array.isArray(current.customers)) {
      current.customers = current.customers.map((c: any) => ({
        ...c,
        totalOrders: 0,
        totalSpent: 0,
        outstandingBalance: 0
      }));
    }
    const ok = saveDatabase(current);
    if (ok) {
      res.json({ success: true, db: current });
    } else {
      res.status(500).json({ error: 'Failed to clear sales data' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Error clearing sales data' });
  }
});

// Import external JSON backup
app.post('/api/db/import', (req, res) => {
  try {
    const importPayload = req.body;
    if (!importPayload.products || !Array.isArray(importPayload.products)) {
      return res.status(400).json({ error: 'Invalid backup schema: missing products collection' });
    }
    const current = loadDatabase();
    const merged = {
      ...current,
      ...importPayload,
      lastUpdated: new Date().toISOString()
    };
    saveDatabase(merged);
    res.json({ success: true, db: merged });
  } catch (err) {
    res.status(400).json({ error: 'Failed to parse import data' });
  }
});

// Image upload endpoint: saves compressed product images to disk (/uploads/...) so Firestore stays lightweight
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

app.post('/api/upload-image', (req, res) => {
  try {
    const body = req.body || {};
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : '';
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) {
      return res.status(400).json({ error: 'Invalid image data URI' });
    }

    const rawExt = match[1].toLowerCase();
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image size must be under 3 MB' });
    }

    const rawHint = typeof body.filenameHint === 'string' ? body.filenameHint : 'product';
    const safeHint = rawHint
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'product';
    const fileName = `${safeHint}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const targetPath = path.join(UPLOAD_DIR, fileName);

    fs.writeFileSync(targetPath, buffer);
    return res.json({
      success: true,
      url: `/uploads/${fileName}`,
      bytes: buffer.length
    });
  } catch (err) {
    console.error('Image upload error:', err);
    return res.status(500).json({ error: 'Failed to save uploaded image' });
  }
});

// Static assets routes to serve product images across all path variants
const publicImagesPath = path.join(__dirname, 'public', 'images');
const srcImagesPath = path.join(__dirname, 'src', 'assets', 'images');
const publicPath = path.join(__dirname, 'public');

const AI_DISCOVERY_LINK_HEADER =
  '</llms.txt>; rel="alternate"; type="text/plain", ' +
  '</index.md>; rel="alternate"; type="text/markdown", ' +
  '</sitemap.xml>; rel="sitemap"; type="application/xml", ' +
  '</.well-known/mcp/server-card.json>; rel="describedby"; type="application/json"';

const staticMimeHeaders = (res: express.Response, filePath: string) => {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  } else if (lower.endsWith('.css')) {
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
  } else if (lower.endsWith('.webmanifest')) {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  } else if (lower.endsWith('.json')) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  } else if (lower.endsWith('.xml')) {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  } else if (lower.endsWith('.md')) {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  } else if (lower.endsWith('.svg')) {
    res.setHeader('Content-Type', 'image/svg+xml');
  } else if (lower.endsWith('.wasm')) {
    res.setHeader('Content-Type', 'application/wasm');
  }

  if (lower.endsWith('index.html') || lower.endsWith('sw.js')) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  } else if (filePath.includes(`${path.sep}dist${path.sep}assets${path.sep}`)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }

  if (lower.endsWith('index.html')) {
    res.setHeader('Link', AI_DISCOVERY_LINK_HEADER);
    res.setHeader('Content-Signal', 'ai-train=yes, search=yes, ai-input=yes');
    res.setHeader('Vary', 'Accept');
  }
};

app.use('/uploads', express.static(UPLOAD_DIR));
app.use('/images', express.static(publicImagesPath));
app.use('/images', express.static(srcImagesPath));
app.use('/assets/images', express.static(publicImagesPath));
app.use('/assets/images', express.static(srcImagesPath));
app.use('/src/assets/images', express.static(publicImagesPath));
app.use('/src/assets/images', express.static(srcImagesPath));

// Explicit AI & Agent Discovery + Markdown Content Negotiation Middleware
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const reqPath = req.path;

  if (reqPath === '/' || reqPath === '/index.html') {
    res.setHeader('Link', AI_DISCOVERY_LINK_HEADER);
    res.setHeader('Content-Signal', 'ai-train=yes, search=yes, ai-input=yes');
    res.setHeader('Vary', 'Accept');

    const accept = String(req.headers.accept || '').toLowerCase();
    if (accept.includes('text/markdown') && req.accepts(['text/html', 'text/markdown']) === 'text/markdown') {
      const mdPath = path.join(publicPath, 'index.md');
      if (fs.existsSync(mdPath)) {
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        return res.sendFile(mdPath);
      }
    }
  }
  return next();
});

// Start dev or production server
async function startServer() {
  const distPath = path.join(__dirname, 'dist');
  const distIndexPath = path.join(distPath, 'index.html');
  const hasDist = fs.existsSync(distIndexPath);
  const isDev = process.env.NODE_ENV === 'development' || !hasDist;

  if (isDev) {
    app.use(express.static(publicPath, { dotfiles: 'allow', setHeaders: staticMimeHeaders }));
    process.env.DISABLE_HMR = process.env.DISABLE_HMR || 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', async (req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (result?.code) {
            const patched = result.code
              .replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR WebSocket disabled */'
              )
              .replace(
                'else throw new SendBeforeConnectError("send was called before connect");',
                'else return;'
              );
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            return res.send(patched);
          }
        } catch {
          // Fall back to default Vite middleware
        }
        return next();
      });

      app.get('/@vite-plugin-pwa/pwa-entry-point-loaded', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.send('export default function registerDevSW() {}\n');
      });
    }

    app.get(['/dev-sw.js', '/sw.js'], (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      return res.send(
        `self.addEventListener('install', () => self.skipWaiting());\n` +
        `self.addEventListener('activate', (event) => {\n` +
        `  event.waitUntil((\n` +
        `    async () => {\n` +
        `      const keys = await caches.keys();\n` +
        `      await Promise.all(keys.map((k) => caches.delete(k)));\n` +
        `      await self.registration.unregister();\n` +
        `    }\n` +
        `  )());\n` +
        `});\n`
      );
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath, { dotfiles: 'allow', setHeaders: staticMimeHeaders }));
    app.use(express.static(publicPath, { dotfiles: 'allow', setHeaders: staticMimeHeaders }));

    // Friendly aliases for static info pages
    app.get('/about', (_req, res) => res.sendFile(path.join(publicPath, 'about.html')));
    app.get('/contact', (_req, res) => res.sendFile(path.join(publicPath, 'contact.html')));
    app.get('/privacy', (_req, res) => res.sendFile(path.join(publicPath, 'privacy.html')));
    app.get('/terms', (_req, res) => res.sendFile(path.join(publicPath, 'terms.html')));

    const validSpaRoutes = new Set(['/', '/index.html', '/catalogue', '/products', '/admin']);

    // Serve SPA shell only on known app routes; return real HTTP 404 on unknown/missing paths
    app.get('*', (req, res) => {
      if (/\.(js|mjs|cjs|jsx|ts|tsx|css|map|wasm|json|webmanifest|png|jpe?g|webp|gif|svg|ico|woff2?)$/i.test(req.path)) {
        return res.status(404).type('application/javascript').send('// Asset not found');
      }
      const cleanPath = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
      if (validSpaRoutes.has(cleanPath)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Link', AI_DISCOVERY_LINK_HEADER);
        res.setHeader('Content-Signal', 'ai-train=yes, search=yes, ai-input=yes');
        res.setHeader('Vary', 'Accept');
        return res.sendFile(distIndexPath);
      }
      const notFoundPath = path.join(publicPath, '404.html');
      if (fs.existsSync(notFoundPath)) {
        return res.status(404).sendFile(notFoundPath);
      }
      return res.status(404).send('404 Not Found');
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Dogar Sabzi Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
