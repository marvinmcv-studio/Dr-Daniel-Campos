(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const bs = (n) => "Bs " + Math.round(n).toLocaleString("es-BO");
  const KEY = "solar_panel_key";
  let key = localStorage.getItem(KEY) || "";

  // D1 stores UTC "YYYY-MM-DD HH:MM:SS"; show Bolivia time (UTC-4)
  const boTime = (s) => {
    const d = new Date(s.replace(" ", "T") + "Z");
    return d.toLocaleString("es-BO", { timeZone: "America/La_Paz", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  };

  async function api(path) {
    const r = await fetch(path, { headers: { "x-panel-key": key }, cache: "no-store" });
    if (r.status === 401) throw Object.assign(new Error("Clave incorrecta"), { auth: true });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Error del servidor");
    return r;
  }

  const bars = (el, rows, fmt) => {
    const max = Math.max(1, ...rows.map((r) => r.v));
    el.innerHTML = rows.length ? rows.map((r) => `<div class="bar"><span title="${esc(r.label)}">${esc(r.label)}</span><i style="width:${(r.v / max) * 100}%"></i><b>${fmt(r)}</b></div>`).join("") : '<p class="empty">Todavía sin datos en este período.</p>';
  };
  const cols = (el, vals, tip) => {
    const max = Math.max(1, ...vals);
    el.innerHTML = vals.map((v, i) => `<div style="height:${(v / max) * 100}%" data-tip="${esc(tip(v, i))}"></div>`).join("");
  };

  function render(d) {
    const t = d.totals;
    $("[data-kpis]").innerHTML = [
      ["Pedidos web", t.orders.toLocaleString("es-BO"), `${t.chatOrders} vía asistente Sol`],
      ["Ventas web", bs(t.revenue), `últimos ${d.days} días`],
      ["Ticket promedio", bs(t.avgTicket), "por pedido"],
      ["Comisiones ahorradas", bs(t.commissionSaved), `estimado vs apps de delivery (${Math.round(d.commissionRate * 100)}%)`, "save"],
      ["Consultas a Sol", t.chats.toLocaleString("es-BO"), "atendidas 24/7 sin personal"],
    ].map(([l, v, s, c]) => `<div class="card kpi ${c ? "kpi--" + c : ""}"><small>${l}</small><strong>${v}</strong><em>${s}</em></div>`).join("");

    const f = d.funnel;
    const steps = [["Abrió el pedido", "funnel_open"], ["Eligió modo", "step_branch"], ["Eligió sucursal", "step_cart"], ["Completó datos", "step_details"], ["Envió pedido", "order_sent"]];
    const top = f.funnel_open || 0;
    bars($("[data-funnel]"), steps.map(([label, k]) => ({ label, v: f[k] || 0 })), (r) => `${r.v}${top ? ` · ${Math.round((r.v / top) * 100)}%` : ""}`);
    bars($("[data-branches]"), d.byBranch.filter((b) => b.orders).map((b) => ({ label: b.name, v: b.revenue, n: b.orders })), (r) => `${bs(r.v)}`);
    bars($("[data-items]"), d.topItems.map((i) => ({ label: i.name, v: i.qty, rev: i.revenue })), (r) => `${r.v} u.`);

    // Fill missing days with zero
    const map = Object.fromEntries(d.byDay.map((x) => [x.day, x.revenue]));
    const n = Math.min(d.days, 60), days = [];
    for (let i = n - 1; i >= 0; i--) { const dt = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); days.push([dt, map[dt] || 0]); }
    cols($("[data-days-chart]"), days.map((x) => x[1]), (v, i) => `${days[i][0].slice(5)} · ${bs(v)}`);
    $("[data-days-axis]").innerHTML = `<span>${days[0][0].slice(5)}</span><span>${days[days.length - 1][0].slice(5)}</span>`;
    cols($("[data-hours]"), d.byHour, (v, h) => `${h}:00 · ${v} pedidos`);

    $("[data-questions]").innerHTML = d.questions.length ? d.questions.map((q) => `<li><time>${boTime(q.created_at)}</time>${esc(q.question)}</li>`).join("") : '<li class="empty">Aún no hay consultas.</li>';
    $("[data-recent]").innerHTML = d.recent.length ? d.recent.map((o) => `<tr>
      <td><b>${esc(o.code)}</b><br><span class="pill ${o.source === "chat" ? "pill--chat" : ""}">${o.source === "chat" ? "Sol" : "Web"}</span></td>
      <td>${boTime(o.created_at)}</td>
      <td>${esc(o.branch)}<br><small>${o.mode === "delivery" ? "Delivery" : "Recoge"}</small></td>
      <td>${esc(o.name)}<br><a href="https://wa.me/${esc(String(o.phone).replace(/\D/g, "").replace(/^(?!591)(\d{8})$/, "591$1"))}" target="_blank" rel="noopener">${esc(o.phone)}</a></td>
      <td>${o.items.map((l) => `${l.qty}× ${esc(l.name)}`).join("<br>")}</td>
      <td>${esc(o.payment)}</td>
      <td class="num"><b>${bs(o.total)}</b></td></tr>`).join("") : '<tr><td colspan="7" class="empty">Todavía no hay pedidos en este período.</td></tr>';
  }

  async function load() {
    try {
      const r = await api(`/api/panel/stats?days=${$("[data-days]").value}`);
      render(await r.json());
      $("[data-login]").hidden = true; $("[data-app]").hidden = false;
    } catch (e) {
      if (e.auth) { localStorage.removeItem(KEY); key = ""; showLogin(e.message); }
      else alert(e.message);
    }
  }
  function showLogin(msg = "") { $("[data-app]").hidden = true; $("[data-login]").hidden = false; $("[data-login-error]").textContent = msg; }

  $("[data-login-form]").addEventListener("submit", (e) => {
    e.preventDefault(); key = e.target.key.value.trim(); localStorage.setItem(KEY, key); load();
  });
  $("[data-days]").addEventListener("change", load);
  $("[data-logout]").addEventListener("click", () => { localStorage.removeItem(KEY); key = ""; showLogin(); });
  $("[data-csv]").addEventListener("click", async () => {
    try {
      const blob = await (await api("/api/panel/orders.csv")).blob();
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `pedidos-el-solar-${new Date().toISOString().slice(0, 10)}.csv` });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { alert(e.message); }
  });
  if (key) load(); else showLogin();
  setInterval(() => { if (key && !document.hidden) load(); }, 60000);
})();
