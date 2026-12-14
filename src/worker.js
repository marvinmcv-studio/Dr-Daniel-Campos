// Pollos El Solar — Worker API
//   GET  /api/data                 menu, branches, business info
//   POST /api/order                validate + save order, return branch WhatsApp link
//   POST /api/chat                 AI receptionist (streams SSE)
//   POST /api/event                funnel analytics
//   GET  /api/panel/stats          owner dashboard data   (x-panel-key)
//   GET  /api/panel/orders.csv     orders export          (x-panel-key)
// Everything else is served from /public by the assets binding.
import { BUSINESS, MENU, BRANCHES, menuById, branchById, branchWhatsapp } from "./data.js";
import { buildSystemPrompt } from "./prompt.js";

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const EVENTS = new Set(["funnel_open", "step_mode", "step_branch", "step_cart", "step_details", "order_sent", "chat_open", "add_to_cart", "geo_used"]);

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });
const bad = (msg, status = 400) => json({ error: msg }, status);
const clean = (v, max = 200) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);

function boliviaNow() {
  return new Date(Date.now() - 4 * 3600e3).toISOString().replace("T", " ").slice(0, 16);
}

async function limited(env, key) {
  if (!env.RATE_LIMITER) return false;
  try { const { success } = await env.RATE_LIMITER.limit({ key }); return !success; } catch { return false; }
}

// ---------------------------------------------------------------- orders
async function createOrder(req, env) {
  let body;
  try { body = await req.json(); } catch { return bad("JSON inválido"); }
  const ip = req.headers.get("cf-connecting-ip") || "anon";
  if (await limited(env, `order:${ip}`)) return bad("Demasiados pedidos seguidos. Probá en un minuto.", 429);

  const mode = body.mode === "pickup" ? "pickup" : "delivery";
  const branch = branchById[body.branchId];
  if (!branch) return bad("Elegí una sucursal.");

  const lines = [];
  for (const it of Array.isArray(body.items) ? body.items.slice(0, 40) : []) {
    const m = menuById[it?.id];
    const qty = Math.min(50, Math.max(0, Math.floor(Number(it?.qty) || 0)));
    if (m && qty) lines.push({ id: m.id, name: m.name, qty, price: m.price, sub: m.price * qty });
  }
  if (!lines.length) return bad("Tu pedido está vacío.");

  const name = clean(body.name, 60);
  const phone = clean(body.phone, 20).replace(/[^\d+]/g, "");
  const address = clean(body.address, 220);
  const notes = clean(body.notes, 300);
  const payment = clean(body.payment, 40) || "Efectivo";
  const change = clean(body.change, 20);
  const coord = (v, lim) => (v === null || v === undefined || v === "" || !Number.isFinite(+v) || Math.abs(+v) > lim ? null : +(+v).toFixed(6));
  let lat = coord(body.lat, 90), lng = coord(body.lng, 180);
  if (lat === null || lng === null) lat = lng = null;
  if (name.length < 2) return bad("Decinos tu nombre.");
  if (phone.replace(/\D/g, "").length < 7) return bad("Revisá tu número de teléfono.");
  if (mode === "delivery" && address.length < 5 && lat === null) return bad("Necesitamos tu dirección o ubicación para el delivery.");

  const total = lines.reduce((s, l) => s + l.sub, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const source = body.source === "chat" ? "chat" : "web";

  let code = `SOL-${Date.now().toString(36).slice(-5).toUpperCase()}`;
  if (env.DB) {
    try {
      const r = await env.DB.prepare(
        `INSERT INTO orders (branch_id, mode, items_json, item_count, total, name, phone, address, lat, lng, payment, notes, source)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
      ).bind(branch.id, mode, JSON.stringify(lines), count, total, name, phone, address, lat, lng, payment, notes, source).run();
      const id = r.meta?.last_row_id;
      if (id) {
        code = `SOL-${1000 + Number(id)}`;
        await env.DB.prepare("UPDATE orders SET code = ? WHERE id = ?").bind(code, id).run();
      }
    } catch (e) {
      console.error("order insert failed", e);
    }
  }

  const sep = "━━━━━━━━━━━━";
  const msg = [
    `🍗 *NUEVO PEDIDO ${code}*`,
    `📍 *Sucursal:* ${branch.name}`,
    mode === "delivery" ? "🛵 *Delivery*" : "🏪 *Retiro en sucursal*",
    sep,
    ...lines.map((l) => `${l.qty}× ${l.name} — Bs ${l.sub}`),
    sep,
    `💰 *Total: Bs ${total}*${mode === "delivery" ? " + delivery" : ""}`,
    "",
    `👤 ${name}`,
    `📞 ${phone}`,
    mode === "delivery" && address ? `🏠 ${address}` : null,
    mode === "delivery" && lat !== null ? `🗺️ https://maps.google.com/?q=${lat},${lng}` : null,
    `💵 Pago: ${payment}${change ? ` (cambio de Bs ${change})` : ""}`,
    notes ? `📝 ${notes}` : null,
    "",
    "Enviado desde la web de El Solar ☀️",
  ].filter((l) => l !== null).join("\n");

  const wa = branchWhatsapp(branch);
  return json({
    code, total, count, branch: { id: branch.id, name: branch.name },
    whatsappUrl: `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`,
    routedToCentral: !branch.whatsapp,
  });
}

// ---------------------------------------------------------------- AI chat
async function chat(req, env, ctx) {
  if (!env.AI) return bad("Asistente no disponible", 503);
  const ip = req.headers.get("cf-connecting-ip") || "anon";
  if (await limited(env, `chat:${ip}`)) return bad("Estás escribiendo muy rápido. Esperá unos segundos 🙂", 429);

  let body;
  try { body = await req.json(); } catch { return bad("JSON inválido"); }
  const history = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant"))
    .slice(-12)
    .map((m) => ({ role: m.role, content: clean(m.content, 1200) }))
    .filter((m) => m.content);
  if (!history.length || history[history.length - 1].role !== "user") return bad("Mensaje vacío");

  const cart = clean(body.cart, 400);
  const messages = [{ role: "system", content: buildSystemPrompt({ now: boliviaNow(), cart: cart || "vacío" }) }, ...history];

  if (env.DB && history.filter((m) => m.role === "user").length === 1) {
    ctx.waitUntil(env.DB.prepare("INSERT INTO chats (question) VALUES (?)").bind(history[0].content.slice(0, 300)).run().catch(() => {}));
  }

  try {
    const stream = await env.AI.run(MODEL, { messages, stream: true, max_tokens: 400, temperature: 0.5 });
    return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" } });
  } catch (e) {
    console.error("ai error", e);
    return bad("El asistente está ocupado. Escribinos por WhatsApp.", 503);
  }
}

// ---------------------------------------------------------------- events
async function track(req, env, ctx) {
  let body;
  try { body = await req.json(); } catch { return new Response(null, { status: 204 }); }
  const name = clean(body.name, 30);
  if (env.DB && EVENTS.has(name)) {
    const branch = branchById[body.branch] ? body.branch : null;
    ctx.waitUntil(env.DB.prepare("INSERT INTO events (name, branch_id, session) VALUES (?,?,?)").bind(name, branch, clean(body.session, 40)).run().catch(() => {}));
  }
  return new Response(null, { status: 204 });
}

// ---------------------------------------------------------------- owner panel
async function authorized(req, env) {
  const given = req.headers.get("x-panel-key") || "";
  const want = env.PANEL_KEY || "";
  if (!want || given.length !== want.length) return false;
  const enc = new TextEncoder();
  return crypto.subtle.timingSafeEqual(enc.encode(given), enc.encode(want));
}

async function stats(req, env) {
  if (!(await authorized(req, env))) return bad("No autorizado", 401);
  if (!env.DB) return bad("Base de datos no configurada", 503);
  const url = new URL(req.url);
  const days = Math.min(365, Math.max(1, parseInt(url.searchParams.get("days") || "30", 10)));
  const since = `-${days} days`;

  const [orders, events, chats, questions] = await Promise.all([
    env.DB.prepare("SELECT id, code, created_at, branch_id, mode, items_json, item_count, total, name, phone, address, payment, source FROM orders WHERE created_at >= datetime('now', ?) ORDER BY id DESC").bind(since).all(),
    env.DB.prepare("SELECT name, COUNT(DISTINCT COALESCE(NULLIF(session,''), id)) AS n FROM events WHERE created_at >= datetime('now', ?) GROUP BY name").bind(since).all(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM chats WHERE created_at >= datetime('now', ?)").bind(since).first(),
    env.DB.prepare("SELECT created_at, question FROM chats ORDER BY id DESC LIMIT 25").all(),
  ]);

  const rows = orders.results || [];
  const revenue = rows.reduce((s, r) => s + r.total, 0);
  const byBranch = {}, byItem = {}, byDay = {}, byHour = Array(24).fill(0);
  for (const r of rows) {
    byBranch[r.branch_id] = byBranch[r.branch_id] || { orders: 0, revenue: 0 };
    byBranch[r.branch_id].orders++; byBranch[r.branch_id].revenue += r.total;
    const day = r.created_at.slice(0, 10);
    byDay[day] = (byDay[day] || 0) + r.total;
    const h = (parseInt(r.created_at.slice(11, 13), 10) + 20) % 24; // UTC → Bolivia (UTC-4)
    byHour[h]++;
    try { for (const l of JSON.parse(r.items_json)) { byItem[l.name] = byItem[l.name] || { qty: 0, revenue: 0 }; byItem[l.name].qty += l.qty; byItem[l.name].revenue += l.sub; } } catch {}
  }
  const funnel = Object.fromEntries((events.results || []).map((e) => [e.name, e.n]));

  return json({
    days,
    commissionRate: BUSINESS.appCommission,
    totals: {
      orders: rows.length, revenue, avgTicket: rows.length ? Math.round(revenue / rows.length) : 0,
      commissionSaved: Math.round(revenue * BUSINESS.appCommission),
      chats: chats?.n || 0, chatOrders: rows.filter((r) => r.source === "chat").length,
    },
    funnel,
    byBranch: BRANCHES.map((b) => ({ id: b.id, name: b.name, ...(byBranch[b.id] || { orders: 0, revenue: 0 }) })).sort((a, b) => b.revenue - a.revenue),
    topItems: Object.entries(byItem).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.qty - a.qty).slice(0, 10),
    byDay: Object.entries(byDay).sort().map(([day, revenue]) => ({ day, revenue })),
    byHour,
    recent: rows.slice(0, 50).map(({ items_json, ...r }) => ({ ...r, branch: branchById[r.branch_id]?.name || r.branch_id, items: JSON.parse(items_json || "[]") })),
    questions: questions.results || [],
  });
}

async function ordersCsv(req, env) {
  if (!(await authorized(req, env))) return bad("No autorizado", 401);
  if (!env.DB) return bad("Base de datos no configurada", 503);
  const { results } = await env.DB.prepare("SELECT code, created_at, branch_id, mode, item_count, total, name, phone, address, payment, notes, source, items_json FROM orders ORDER BY id DESC LIMIT 5000").all();
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["codigo", "fecha_utc", "sucursal", "modo", "items", "total_bs", "nombre", "telefono", "direccion", "pago", "notas", "origen", "detalle"];
  const body = results.map((r) => [r.code, r.created_at, branchById[r.branch_id]?.name || r.branch_id, r.mode, r.item_count, r.total, r.name, r.phone, r.address, r.payment, r.notes, r.source,
    JSON.parse(r.items_json || "[]").map((l) => `${l.qty}x ${l.name}`).join(" | ")].map(esc).join(","));
  return new Response("﻿" + [head.join(","), ...body].join("\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="pedidos-el-solar.csv"`, "cache-control": "no-store" },
  });
}

// ---------------------------------------------------------------- router
export default {
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    const m = req.method;
    try {
      if (pathname === "/api/data" && m === "GET")
        return json({ business: { ...BUSINESS, appCommission: undefined }, menu: MENU, branches: BRANCHES.map(({ whatsapp, ...b }) => b) }, 200, { "cache-control": "public, max-age=300" });
      if (pathname === "/api/order" && m === "POST") return createOrder(req, env);
      if (pathname === "/api/chat" && m === "POST") return chat(req, env, ctx);
      if (pathname === "/api/event" && m === "POST") return track(req, env, ctx);
      if (pathname === "/api/panel/stats" && m === "GET") return stats(req, env);
      if (pathname === "/api/panel/orders.csv" && m === "GET") return ordersCsv(req, env);
      if (pathname.startsWith("/api/")) return bad("No encontrado", 404);
    } catch (e) {
      console.error(e);
      return bad("Error interno", 500);
    }
    return env.ASSETS.fetch(req);
  },
};
