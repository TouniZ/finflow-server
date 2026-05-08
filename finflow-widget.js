// FinFlow – Scriptable Widget
// Sizes: small · medium · large
// Server: https://finflow-server-production.up.railway.app

const BASE = "https://finflow-server-production.up.railway.app";

// ── Palette ───────────────────────────────────────────────────────────────────
const C = {
  bg:     new Color("#0d0d0f"),
  usdt:   new Color("#26a17b"),
  green:  new Color("#4fc3a1"),
  purple: new Color("#7c6cfc"),
  yellow: new Color("#fca84c"),
  red:    new Color("#fc6c8f"),
  text:   new Color("#f0eeff"),
  sub:    new Color("#9d9bb5"),
  div:    new Color("#1e1e2a"),
};

// ── Fetch ─────────────────────────────────────────────────────────────────────
async function fetchData() {
  const req = new Request(`${BASE}/widget`);
  req.timeoutInterval = 10;
  return await req.loadJSON();
}

// ── Formatters ────────────────────────────────────────────────────────────────
function fmtARS(n) {
  const abs = Math.abs(Math.round(n || 0)).toString();
  const chunks = [];
  for (let i = abs.length; i > 0; i -= 3)
    chunks.unshift(abs.slice(Math.max(0, i - 3), i));
  return (n < 0 ? "-$" : "$") + chunks.join(".");
}

function fmtUSDT(n) {
  return parseFloat(n || 0).toFixed(2);
}

function fmtAge(iso) {
  if (!iso) return "—";
  const m = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (m <  1)  return "ahora";
  if (m < 60)  return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

function daysColor(d) {
  if (d <= 1) return C.red;
  if (d <= 3) return C.yellow;
  return C.green;
}

function daysLabel(d) {
  if (d === 0) return "hoy";
  if (d === 1) return "mañana";
  return `${d}d`;
}

// ── Layout helpers ────────────────────────────────────────────────────────────
function addTitle(parent, size) {
  const t = parent.addText("fin·flow");
  t.font = Font.boldSystemFont(size);
  t.textColor = C.purple;
}

function balCol(parent, label, value, color, fontSize) {
  const col = parent.addStack();
  col.layoutVertically();
  const lbl = col.addText(label);
  lbl.font = Font.systemFont(9);
  lbl.textColor = C.sub;
  const val = col.addText(value);
  val.font = Font.boldSystemFont(fontSize);
  val.textColor = color;
  val.minimumScaleFactor = 0.5;
}

function addDivider(parent) {
  const d = parent.addStack();
  d.backgroundColor = C.div;
  d.size = new Size(0, 1);
}

function addProgressBar(parent, pct, color, barWidth) {
  const W = barWidth || 140, H = 5;
  const outer = parent.addStack();
  outer.backgroundColor = C.div;
  outer.cornerRadius = H;
  outer.size = new Size(W, H);
  const fill = outer.addStack();
  fill.backgroundColor = color;
  fill.cornerRadius = H;
  fill.size = new Size(Math.max(H, Math.min(W, Math.round(W * pct))), H);
}

// ── Small ─────────────────────────────────────────────────────────────────────
function buildSmall(w, d) {
  w.setPadding(14, 16, 14, 16);

  addTitle(w, 11);
  w.addSpacer(8);

  const uLbl = w.addText("USDT");
  uLbl.font = Font.systemFont(9);
  uLbl.textColor = C.sub;
  const uVal = w.addText(fmtUSDT(d.balUSDT));
  uVal.font = Font.boldSystemFont(26);
  uVal.textColor = C.usdt;
  uVal.minimumScaleFactor = 0.5;

  w.addSpacer(8);

  const aLbl = w.addText("ARS");
  aLbl.font = Font.systemFont(9);
  aLbl.textColor = C.sub;
  const aVal = w.addText(fmtARS(d.balARS));
  aVal.font = Font.boldSystemFont(22);
  aVal.textColor = d.balARS < 0 ? C.red : C.green;
  aVal.minimumScaleFactor = 0.5;

  w.addSpacer(null);

  const upd = w.addText(`↻ ${fmtAge(d.updatedAt)}`);
  upd.font = Font.systemFont(8);
  upd.textColor = C.sub;
}

// ── Medium ────────────────────────────────────────────────────────────────────
function buildMedium(w, d) {
  w.setPadding(12, 16, 12, 16);

  // Header
  const hdr = w.addStack();
  hdr.layoutHorizontally();
  hdr.centerAlignContent();
  addTitle(hdr, 11);
  hdr.addSpacer(null);
  const age = hdr.addText(`↻ ${fmtAge(d.updatedAt)}`);
  age.font = Font.systemFont(9);
  age.textColor = C.sub;

  w.addSpacer(8);

  // Balances
  const bal = w.addStack();
  bal.layoutHorizontally();
  balCol(bal, "USDT", fmtUSDT(d.balUSDT), C.usdt, 28);
  bal.addSpacer(null);
  balCol(bal, "ARS", fmtARS(d.balARS), d.balARS < 0 ? C.red : C.green, 28);

  w.addSpacer(8);
  addDivider(w);
  w.addSpacer(8);

  // P2P row
  const p2pRow = w.addStack();
  p2pRow.layoutHorizontally();
  p2pRow.centerAlignContent();
  const p2pLbl = p2pRow.addText("Binance P2P");
  p2pLbl.font = Font.systemFont(11);
  p2pLbl.textColor = C.sub;
  p2pRow.addSpacer(null);
  const p2pVal = p2pRow.addText(fmtARS(d.p2pSell));
  p2pVal.font = Font.boldSystemFont(12);
  p2pVal.textColor = C.yellow;

  w.addSpacer(6);

  // Next pago
  const pagoRow = w.addStack();
  pagoRow.layoutHorizontally();
  pagoRow.centerAlignContent();
  if (d.nextPago) {
    const name = pagoRow.addText(`${d.nextPago.icon || "💳"} ${d.nextPago.name}`);
    name.font = Font.systemFont(11);
    name.textColor = C.text;
    pagoRow.addSpacer(null);
    const days = pagoRow.addText(daysLabel(d.nextPago.daysUntil));
    days.font = Font.boldSystemFont(12);
    days.textColor = daysColor(d.nextPago.daysUntil);
  } else {
    const none = pagoRow.addText("Sin pagos próximos");
    none.font = Font.systemFont(11);
    none.textColor = C.sub;
  }
}

// ── Large ─────────────────────────────────────────────────────────────────────
function buildLarge(w, d) {
  w.setPadding(16, 18, 16, 18);

  // Header
  const hdr = w.addStack();
  hdr.layoutHorizontally();
  hdr.centerAlignContent();
  addTitle(hdr, 13);
  hdr.addSpacer(null);
  const age = hdr.addText(`↻ ${fmtAge(d.updatedAt)}`);
  age.font = Font.systemFont(10);
  age.textColor = C.sub;

  w.addSpacer(12);

  // Balances
  const bal = w.addStack();
  bal.layoutHorizontally();
  balCol(bal, "USDT", fmtUSDT(d.balUSDT), C.usdt, 34);
  bal.addSpacer(null);
  balCol(bal, "ARS", fmtARS(d.balARS), d.balARS < 0 ? C.red : C.green, 34);

  w.addSpacer(12);
  addDivider(w);
  w.addSpacer(12);

  // P2P (buy + sell)
  const p2pRow = w.addStack();
  p2pRow.layoutHorizontally();
  p2pRow.centerAlignContent();
  const p2pLbl = p2pRow.addText("Binance P2P");
  p2pLbl.font = Font.systemFont(12);
  p2pLbl.textColor = C.sub;
  p2pRow.addSpacer(null);
  if (d.p2pBuy > 0) {
    const buy = p2pRow.addText(`${fmtARS(d.p2pBuy)}  `);
    buy.font = Font.systemFont(11);
    buy.textColor = C.sub;
  }
  const sell = p2pRow.addText(fmtARS(d.p2pSell));
  sell.font = Font.boldSystemFont(13);
  sell.textColor = C.yellow;

  w.addSpacer(10);

  // Next pago
  const pagoRow = w.addStack();
  pagoRow.layoutHorizontally();
  pagoRow.centerAlignContent();
  if (d.nextPago) {
    const name = pagoRow.addText(`${d.nextPago.icon || "💳"} ${d.nextPago.name}`);
    name.font = Font.systemFont(12);
    name.textColor = C.text;
    pagoRow.addSpacer(null);
    const days = pagoRow.addText(daysLabel(d.nextPago.daysUntil));
    days.font = Font.boldSystemFont(13);
    days.textColor = daysColor(d.nextPago.daysUntil);
    if (d.nextPago.monto) {
      const monto = pagoRow.addText(`  ${fmtARS(d.nextPago.monto)}`);
      monto.font = Font.systemFont(11);
      monto.textColor = C.sub;
    }
  } else {
    const none = pagoRow.addText("Sin pagos próximos");
    none.font = Font.systemFont(12);
    none.textColor = C.sub;
  }

  w.addSpacer(12);
  addDivider(w);
  w.addSpacer(12);

  // Mínimo mensual
  const minRow = w.addStack();
  minRow.layoutHorizontally();
  minRow.centerAlignContent();
  const minLbl = minRow.addText("Mínimo mensual");
  minLbl.font = Font.systemFont(12);
  minLbl.textColor = C.sub;
  minRow.addSpacer(null);
  const minARS = minRow.addText(fmtARS(d.minIndispensable));
  minARS.font = Font.boldSystemFont(13);
  minARS.textColor = C.text;
  const minU = minRow.addText(`  ${parseFloat(d.minUSDT || 0).toFixed(1)} u`);
  minU.font = Font.systemFont(11);
  minU.textColor = C.sub;

  w.addSpacer(10);

  // USDT este mes + progress bar
  const earned = parseFloat(d.usdtThisMonth) || 0;
  const target = parseFloat(d.minUSDT)       || 0;
  const pct    = target > 0 ? Math.min(earned / target, 1) : 0;
  const barColor = pct >= 1 ? C.green : C.usdt;

  const monthRow = w.addStack();
  monthRow.layoutHorizontally();
  monthRow.centerAlignContent();
  const monthLbl = monthRow.addText("Este mes");
  monthLbl.font = Font.systemFont(12);
  monthLbl.textColor = C.sub;
  monthRow.addSpacer(null);
  const monthVal = monthRow.addText(`${fmtUSDT(earned)} USDT`);
  monthVal.font = Font.boldSystemFont(13);
  monthVal.textColor = C.usdt;

  w.addSpacer(8);

  const pbRow = w.addStack();
  pbRow.layoutHorizontally();
  pbRow.centerAlignContent();
  addProgressBar(pbRow, pct, barColor, 180);
  pbRow.addSpacer(null);
  const pctLbl = pbRow.addText(`${Math.round(pct * 100)}%`);
  pctLbl.font = Font.boldSystemFont(11);
  pctLbl.textColor = pct >= 1 ? C.green : C.sub;
}

// ── Error state ───────────────────────────────────────────────────────────────
function buildError(w) {
  w.setPadding(16, 18, 16, 18);
  addTitle(w, 13);
  w.addSpacer(10);
  const errLbl = w.addText("Sin conexión");
  errLbl.font = Font.boldSystemFont(16);
  errLbl.textColor = C.red;
  w.addSpacer(4);
  const hint = w.addText("Reintentando en 15 min…");
  hint.font = Font.systemFont(10);
  hint.textColor = C.sub;
}

// ── Entry point ───────────────────────────────────────────────────────────────
async function run() {
  let data = null;
  try {
    data = await fetchData();
  } catch (e) {
    console.log(`[FinFlow] fetch error: ${e.message}`);
  }

  const family = config.widgetFamily ?? "medium";
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

  if (!data) {
    buildError(w);
  } else if (family === "small") {
    buildSmall(w, data);
  } else if (family === "large") {
    buildLarge(w, data);
  } else {
    buildMedium(w, data);
  }

  if (config.runsInWidget) {
    Script.setWidget(w);
  } else {
    await w.presentMedium();
  }

  Script.complete();
}

run();
