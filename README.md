# FinFlow Server

Minimal Express + SQLite backend for the FinFlow personal finance app. Designed to run on **Railway** and be consumed by an **iOS Scriptable** widget.

---

## Deploy to Railway

1. Push this repo to GitHub.
2. In Railway → **New Project → Deploy from GitHub repo** → select this repo.
3. Add a **Volume** (Railway dashboard → your service → **Volumes**):
   - Mount path: `/data`
4. Set the environment variable:
   ```
   DB_PATH=/data/finflow.db
   ```
   Railway injects `PORT` automatically.
5. Railway will detect `railway.toml` and run `node server.js`.

Your public URL will look like `https://finflow-server-xxxx.up.railway.app`.

---

## Endpoints

### `POST /sync`

Receives the full FinFlow data payload and persists it.

**Request body:**
```json
{
  "txs": [...],
  "cats": {...},
  "cuentas": [...],
  "budgets": {...},
  "metas": [...],
  "deudas": [...],
  "pagos": [...],
  "p2pData": { "sell": 1250, "buy": 1230 }
}
```

**Response:**
```json
{ "ok": true, "ts": "2026-05-08T12:00:00.000Z" }
```

---

### `GET /widget`

Returns a compact JSON payload optimised for the Scriptable widget.

**Response:**
```json
{
  "balUSDT": 412.5,
  "balARS": 85000,
  "p2pSell": 1250,
  "p2pBuy": 1230,
  "minIndispensable": 45000,
  "minUSDT": 36.29,
  "usdtThisMonth": 200,
  "nextPago": {
    "name": "Netflix",
    "icon": "📺",
    "daysUntil": 3,
    "monto": 2900
  },
  "updatedAt": "2026-05-08T12:00:00.000Z"
}
```

**Field definitions:**

| Field | Description |
|---|---|
| `balUSDT` | Total USDT acquired minus USDT sold |
| `balARS` | ARS ingresos + ventas×p2pSell − gastos |
| `p2pSell` | Last known Binance P2P sell price |
| `p2pBuy` | Last known Binance P2P buy price |
| `minIndispensable` | Essential budget categories + fixed pagos |
| `minUSDT` | `minIndispensable` ÷ P2P mid price |
| `usdtThisMonth` | USDT acquired this calendar month |
| `nextPago` | Earliest upcoming unpaid pago (or `null`) |
| `updatedAt` | ISO timestamp of last `/sync` call |

---

### `GET /data`

Returns the full raw JSON blob (for backup / restore).

---

### `GET /health`

Returns server uptime.

```json
{ "ok": true, "uptime": 3600 }
```

---

## p2pData field names

The server accepts any of these field names so the iOS app can use whatever is convenient:

| Meaning | Accepted keys |
|---|---|
| Sell price | `sell`, `precioVenta`, `sellPrice` |
| Buy price | `buy`, `precioCompra`, `buyPrice` |

---

## Local development

```bash
npm install
node server.js
# Server runs on http://localhost:3000
```

Test sync:
```bash
curl -X POST http://localhost:3000/sync \
  -H "Content-Type: application/json" \
  -d '{"txs":[],"cats":{},"budgets":{},"pagos":[],"p2pData":{"sell":1250,"buy":1230}}'
```
