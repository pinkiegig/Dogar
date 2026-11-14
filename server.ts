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

app.use(express.json({ limit: '20mb' }));

// Ensure persistent storage directory and file exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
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
      address: 'Multan Chungi Sabzi Mandi, Lahore',
      city: 'Lahore, Pakistan',
      currency: 'PKR',
      defaultDeliveryFee: 150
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

function loadDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error reading db.json, reinitializing:', err);
  }
  const initDb = getInitialDatabase();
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

// Static assets routes to serve product images across all path variants
const publicImagesPath = path.join(__dirname, 'public', 'images');
const srcImagesPath = path.join(__dirname, 'src', 'assets', 'images');
const publicPath = path.join(__dirname, 'public');

app.use('/images', express.static(publicImagesPath));
app.use('/images', express.static(srcImagesPath));
app.use('/assets/images', express.static(publicImagesPath));
app.use('/assets/images', express.static(srcImagesPath));
app.use('/src/assets/images', express.static(publicImagesPath));
app.use('/src/assets/images', express.static(srcImagesPath));
app.use(express.static(publicPath));

// Start dev or production server
async function startServer() {
  const distPath = path.join(__dirname, 'dist');
  const hasDist = fs.existsSync(path.join(distPath, 'index.html'));
  const isDev = process.env.NODE_ENV === 'development' || (!hasDist && process.env.NODE_ENV !== 'production');

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Dogar Sabzi Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
