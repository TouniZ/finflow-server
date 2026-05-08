const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'finflow.db');

// ── Database ─────────────────────────────────────────────────────────────────
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.exec('CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT)');

const stmtGet = db.prepare('SELECT value FROM kv WHERE key = ?');
const stmtSet = db.prepare('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)');

function getData() {
  const row = stmtGet.get('finflow_data');
  return row ? JSON.parse(row.value) : null;
}

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ── POST /sync ────────────────────────────────────────────────────────────────
app.post('/sync', (req, res) => {
  try {
    const ts = new Date().toISOString();
    stmtSet.run('finflow_data', JSON.stringify({ ...req.body, _syncedAt: ts }));
    res.json({ ok: true, ts });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /widget ───────────────────────────────────────────────────────────────
app.get('/widget', (req, res) => {
  try {
    const data = getData();
    if (!data) return res.status(404).json({ error: 'No data synced yet' });

    const { txs = [], cats = {}, budgets = {}, pagos = [], p2pData = {} } = data;

    // P2P prices — accept multiple possible field names from the iOS app
    const p2pSell = Number(p2pData.sell ?? p2pData.precioVenta ?? p2pData.sellPrice ?? 0);
    const p2pBuy  = Number(p2pData.buy  ?? p2pData.precioCompra ?? p2pData.buyPrice  ?? 0);
    const p2pMid  = (p2pSell + p2pBuy) > 0 ? (p2pSell + p2pBuy) / 2 : p2pSell || p2pBuy;

    // balUSDT = USDT acquired − USDT sold
    const balUSDT =
      txs.filter(t => t.tipo === 'usdt').reduce((s, t) => s + (Number(t.usdt) || 0), 0) -
      txs.filter(t => t.tipo === 'venta').reduce((s, t) => s + (Number(t.usdt) || 0), 0);

    // balARS = ingresos + ventas*p2pSell − gastos
    const balARS =
      txs.filter(t => t.tipo === 'ingreso').reduce((s, t) => s + (Number(t.monto) || 0), 0) +
      txs.filter(t => t.tipo === 'venta').reduce((s, t) => s + (Number(t.usdt) || 0) * p2pSell, 0) -
      txs.filter(t => t.tipo === 'gasto').reduce((s, t) => s + (Number(t.monto) || 0), 0);

    // usdtThisMonth — USDT acquired in the current calendar month
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const usdtThisMonth = txs
      .filter(t => t.tipo === 'usdt' && new Date(t.fecha ?? t.date ?? 0) >= monthStart)
      .reduce((s, t) => s + (Number(t.usdt) || 0), 0);

    // minIndispensable — essential budget + recurring pagos
    // cats can be an array [{id, esencial}] or a map {id: {esencial}}
    const esencialIds = new Set(
      Array.isArray(cats)
        ? cats.filter(c => c.esencial).map(c => String(c.id))
        : Object.entries(cats).filter(([, c]) => c.esencial).map(([id]) => id)
    );

    // budgets can be an array [{catId, monto}] or a map {catId: monto}
    const budgetSum = Array.isArray(budgets)
      ? budgets.filter(b => esencialIds.has(String(b.catId))).reduce((s, b) => s + (Number(b.monto) || 0), 0)
      : Object.entries(budgets).filter(([id]) => esencialIds.has(id)).reduce((s, [, v]) => s + (Number(v) || 0), 0);

    const pagosSum = pagos
      .filter(p => p.tipo === 'fijo' && p.monto)
      .reduce((s, p) => s + (Number(p.monto) || 0), 0);

    const minIndispensable = budgetSum + pagosSum;
    const minUSDT = p2pMid > 0 ? minIndispensable / p2pMid : 0;

    // nextPago — earliest upcoming unpaid pago
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const nextPago = pagos
      .filter(p => !p.pagado)
      .map(p => {
        let daysUntil = null;
        if (p.tipo === 'fijo' && p.diaInicio != null) {
          const due = new Date(today);
          due.setDate(Number(p.diaInicio));
          if (due < today) due.setMonth(due.getMonth() + 1);
          daysUntil = Math.round((due - today) / 86_400_000);
        } else if (p.tipo === 'unica' && (p.fechaIni ?? p.fecha)) {
          const due = new Date(p.fechaIni ?? p.fecha);
          due.setHours(0, 0, 0, 0);
          daysUntil = Math.round((due - today) / 86_400_000);
        }
        return { ...p, daysUntil };
      })
      .filter(p => p.daysUntil != null && p.daysUntil >= 0)
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .map(p => ({ name: p.nombre ?? p.name, icon: p.icono ?? p.icon, daysUntil: p.daysUntil, monto: p.monto }))[0] ?? null;

    res.json({
      balUSDT,
      balARS,
      p2pSell,
      p2pBuy,
      minIndispensable,
      minUSDT,
      usdtThisMonth,
      nextPago,
      updatedAt: data._syncedAt ?? null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /data ─────────────────────────────────────────────────────────────────
app.get('/data', (req, res) => {
  try {
    const data = getData();
    if (!data) return res.status(404).json({ error: 'No data found' });
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /health ───────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ ok: true, uptime: Math.floor(process.uptime()) });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

app.listen(PORT, () => {
  console.log(`[${new Date().toISOString()}] FinFlow listening on port ${PORT}`);
});
