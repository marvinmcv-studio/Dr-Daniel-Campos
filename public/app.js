// Pollos El Solar — site, order funnel, branches, AI receptionist, motion
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(pointer: fine)").matches;
  const mobile = () => innerWidth <= 640;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const session = (() => { let s = store.get("solar_sid"); if (!s) { s = Math.random().toString(36).slice(2, 12); store.set("solar_sid", s); } return s; })();
  const track = (name, branch) => {
    try { navigator.sendBeacon?.("/api/event", new Blob([JSON.stringify({ name, branch, session })], { type: "application/json" })); } catch {}
  };
  const toastEl = $("[data-toast]");
  let toastT;
  const toast = (msg) => { toastEl.textContent = msg; toastEl.classList.add("is-on"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("is-on"), 2200); };

  // ------------------------------------------------------------------ data
  let MENU = [], BRANCHES = [], BIZ = {}, byId = {}, branchById = {};
  let userLoc = null;

  const km = (a, b) => {
    const R = 6371, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  };
  const fmtKm = (d) => (d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(1).replace(".", ",")} km`);
  const sortedBranches = () => {
    if (!userLoc) return BRANCHES.map((b) => ({ ...b, d: null }));
    return BRANCHES.map((b) => ({ ...b, d: km(userLoc, b) })).sort((a, b) => a.d - b.d);
  };

  function locate() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("Tu navegador no permite ubicación"));
      navigator.geolocation.getCurrentPosition(
        (p) => { userLoc = { lat: p.coords.latitude, lng: p.coords.longitude }; track("geo_used"); resolve(userLoc); },
        () => reject(new Error("No pudimos obtener tu ubicación")),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 120000 }
      );
    });
  }

  // ------------------------------------------------------------------ cart
  const cart = new Map(Object.entries(store.get("solar_cart", {})));
  const cartCount = () => [...cart.values()].reduce((s, q) => s + q, 0);
  const cartTotal = () => [...cart].reduce((s, [id, q]) => s + (byId[id]?.price || 0) * q, 0);
  const cartSummary = () => [...cart].map(([id, q]) => `${q}x ${byId[id]?.name}`).join(", ");

  function saveCart() {
    for (const [id, q] of cart) if (!byId[id] || q <= 0) cart.delete(id);
    store.set("solar_cart", Object.fromEntries(cart));
    const n = cartCount(), t = cartTotal();
    $$("[data-cart-count]").forEach((e) => (e.textContent = n));
    $$("[data-cart-total]").forEach((e) => (e.textContent = t));
    body.classList.toggle("has-cart", n > 0);
    const ob = $("[data-orderbar-main]");
    if (ob) ob.textContent = n ? `Ver pedido · Bs ${t}` : "Pedí ahora";
    $$(".dish[data-id], .combo[data-id]").forEach((el) => {
      const q = cart.get(el.dataset.id) || 0;
      el.classList.toggle("in-cart", q > 0);
      const b = $(".dish__qty", el); if (b) b.textContent = q;
    });
    if (funnel.open) renderCartStep();
  }

  function flyFrom(srcImg) {
    if (!srcImg || reduced) return;
    const target = mobile() ? $("[data-orderbar-main]") : $(".cart-btn");
    if (!target) return;
    const a = srcImg.getBoundingClientRect(), b = target.getBoundingClientRect();
    if (!a.width) return;
    const img = document.createElement("img");
    img.src = srcImg.currentSrc || srcImg.src; img.className = "fly"; img.alt = "";
    document.body.appendChild(img);
    const sx = a.left + a.width / 2 - 45, sy = a.top + a.height / 2 - 45;
    const ex = b.left + b.width / 2 - 45, ey = b.top + b.height / 2 - 45;
    const mx = (sx + ex) / 2, my = Math.min(sy, ey) - 140;
    img.animate([
      { transform: `translate(${sx}px,${sy}px) scale(1) rotate(0)`, opacity: 1 },
      { transform: `translate(${mx}px,${my}px) scale(.8) rotate(-25deg)`, opacity: 1, offset: .5 },
      { transform: `translate(${ex}px,${ey}px) scale(.15) rotate(-60deg)`, opacity: .4 },
    ], { duration: 750, easing: "cubic-bezier(.5,0,.5,1)" }).onfinish = () => {
      img.remove();
      target.classList.remove("bump"); void target.offsetWidth; target.classList.add("bump");
    };
  }

  function addToCart(id, qty = 1, srcImg, silent) {
    const m = byId[id]; if (!m) return;
    cart.set(id, Math.min(50, (cart.get(id) || 0) + qty));
    saveCart(); flyFrom(srcImg); track("add_to_cart");
    if (!silent) toast(`+${qty} ${m.name} · Total Bs ${cartTotal()}`);
  }

  // ------------------------------------------------------------------ menu rendering
  function renderCombos() {
    $("#combos-grid").innerHTML = MENU.filter((m) => m.cat === "combos").map((m) => `
      <article class="combo reveal" data-id="${m.id}">
        <div class="combo__media"><img src="${m.img}" alt="${esc(m.name)}" loading="lazy" width="800" height="800"></div>
        <div class="combo__body">
          ${m.was ? `<span class="tag tag--hot">Promo · ahorrás Bs ${m.was - m.price}</span>` : ""}
          <h3>${esc(m.name)}</h3>
          <p>${esc(m.desc)}</p>
          ${m.serves ? `<span class="combo__serves">Para ${m.serves} personas</span>` : ""}
          <div class="combo__foot">
            <span class="price">Bs ${m.price}${m.was ? `<span class="was">Bs ${m.was}</span>` : ""}</span>
            <button class="btn btn--yellow btn--sm" type="button" data-add="${m.id}">Agregar</button>
          </div>
        </div>
      </article>`).join("");
  }

  let currentTab = "platos";
  function renderMenu(cat) {
    currentTab = cat;
    $("#menu-grid").innerHTML = MENU.filter((m) => m.cat === cat).map((m, i) => `
      <article class="dish" style="--i:${i}" data-id="${m.id}">
        <div class="dish__img"><img src="${m.img}" alt="" loading="lazy" width="400" height="400"><span class="dish__qty">0</span></div>
        <div class="dish__body"><h3>${esc(m.name)}</h3><p>${esc(m.desc)}</p></div>
        <div class="dish__foot"><span class="dish__price">Bs ${m.price}</span>
          <button class="dish__add" type="button" data-add="${m.id}" aria-label="Agregar ${esc(m.name)} al pedido">+</button></div>
      </article>`).join("");
    saveCart();
  }

  function movePill() {
    const sel = $('.tabs [aria-selected="true"]'), pill = $(".tabs__pill");
    if (!sel || !pill) return;
    pill.style.left = sel.offsetLeft + "px"; pill.style.width = sel.offsetWidth + "px";
  }
  const tabs = $$("[data-tab]");
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => { tabs.forEach((x) => x.setAttribute("aria-selected", String(x === t))); movePill(); renderMenu(t.dataset.tab); });
    t.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); n.click();
    });
  });
  addEventListener("resize", movePill);

  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]");
    if (add) {
      const card = add.closest(".dish, .combo, .qp");
      addToCart(add.dataset.add, 1, card && $("img", card));
    }
  });

  // ------------------------------------------------------------------ funnel
  const funnel = $("#funnel");
  const form = $("form", funnel);
  const st = { mode: null, branch: null, step: "mode", history: [], visited: new Set() };
  const ORDER = ["mode", "branch", "cart", "details"];
  const nextBtn = $("[data-funnel-next]");
  const remembered = store.get("solar_customer", {});

  function needs(s) {
    if (s === "mode") return !st.mode;
    if (s === "branch") return !st.branch;
    if (s === "cart") return cartCount() === 0 || !st.visited.has("cart");
    return true;
  }
  function firstNeeded(exclude) { return ORDER.find((s) => s !== exclude && needs(s)) || "details"; }

  function go(step, push = true) {
    if (push && st.step && st.step !== step && st.step !== "done") st.history.push(st.step);
    st.step = step; st.visited.add(step);
    $$(".step", funnel).forEach((el) => el.classList.toggle("is-active", el.dataset.step === step));
    funnel.classList.toggle("is-done", step === "done");
    const idx = ORDER.indexOf(step);
    $$("[data-step-dot]", funnel).forEach((d) => {
      const i = ORDER.indexOf(d.dataset.stepDot);
      d.classList.toggle("is-current", i === idx);
      d.classList.toggle("is-done", step === "done" || (i !== idx && !needs(d.dataset.stepDot) && d.dataset.stepDot !== "details"));
    });
    $("[data-funnel-back]").hidden = !st.history.length || step === "done";
    if (step === "branch") renderBranchPick();
    if (step === "cart") renderCartStep();
    if (step === "details") fillDetails();
    updateNext();
    $(".funnel__body", funnel).scrollTop = 0;
    track("step_" + step, st.branch);
  }

  function updateNext() {
    const s = st.step;
    nextBtn.hidden = s === "mode";
    nextBtn.disabled = (s === "branch" && !st.branch) || (s === "cart" && !cartCount());
    nextBtn.textContent = s === "details" ? "Enviar por WhatsApp" : "Continuar";
    $("[data-foot-label]").textContent = s === "details" && st.mode === "delivery" ? "Total + delivery" : "Total";
  }

  function openFunnel(start) {
    if (!MENU.length) return toast("Cargando el menú…");
    closeChat();
    st.history = [];
    st.step = null;
    if (start === "cart") st.visited.delete("cart");
    funnel.classList.remove("is-closing");
    if (!funnel.open) funnel.showModal();
    body.style.overflow = "hidden";
    track("funnel_open", st.branch);
    go(start === "cart" ? "cart" : firstNeeded(), false);
  }
  function closeFunnel() {
    if (!funnel.open) return;
    funnel.classList.add("is-closing");
    setTimeout(() => { funnel.close(); funnel.classList.remove("is-closing", "is-done"); body.style.overflow = ""; if (st.step === "done") st.step = null; }, reduced ? 0 : 320);
  }
  funnel.addEventListener("cancel", (e) => { e.preventDefault(); closeFunnel(); });
  funnel.addEventListener("click", (e) => { if (e.target === funnel) closeFunnel(); });
  $$("[data-funnel-close]").forEach((b) => b.addEventListener("click", closeFunnel));
  $("[data-funnel-back]").addEventListener("click", () => { const p = st.history.pop(); if (p) go(p, false); });
  document.addEventListener("click", (e) => { const o = e.target.closest("[data-open-funnel]"); if (o) { e.preventDefault(); openFunnel(o.dataset.openFunnel); } });

  // step: mode
  $$("[data-mode]").forEach((b) => b.addEventListener("click", () => {
    st.mode = b.dataset.mode;
    $$("[data-mode]").forEach((x) => x.classList.toggle("is-selected", x === b));
    setTimeout(() => go(firstNeeded("mode")), reduced ? 0 : 180);
  }));

  // step: branch
  function renderBranchPick() {
    const list = sortedBranches();
    $("[data-branch-pick]").innerHTML = list.map((b, i) => `
      <label class="bp">
        <input type="radio" name="branch" value="${b.id}" ${st.branch === b.id ? "checked" : ""}>
        <img src="${b.img}" alt="" loading="lazy" width="56" height="56">
        <span><strong>${esc(b.name)}</strong><small>${esc(b.zone)} · ${esc(b.hours)}</small>${userLoc && i === 0 ? '<br><span class="bp__near">Más cercana</span>' : ""}</span>
        <span class="bp__km">${b.d !== null ? fmtKm(b.d) : ""}</span>
      </label>`).join("");
  }
  $("[data-branch-pick]").addEventListener("change", (e) => { if (e.target.name === "branch") { st.branch = e.target.value; updateNext(); } });
  $("[data-funnel-geo]").addEventListener("click", async () => {
    const btn = $("[data-funnel-geo]"), msg = $("[data-geo-msg]");
    msg.textContent = "Buscando tu ubicación…";
    try {
      await locate();
      const near = sortedBranches()[0];
      st.branch = near.id;
      btn.classList.add("is-done");
      msg.textContent = `Te prepara ${near.name}, a ${fmtKm(near.d)} de vos`;
      renderBranchPick(); updateNext(); syncBranchList();
    } catch (err) { msg.textContent = err.message + ". Elegí de la lista."; }
  });

  // step: cart
  function renderCartStep() {
    $("[data-cart-lines]").innerHTML = [...cart].map(([id, q]) => {
      const m = byId[id]; if (!m) return "";
      return `<div class="cl"><img src="${m.img}" alt="" width="56" height="56"><div><strong>${esc(m.name)}</strong><small>Bs ${m.price * q}</small></div>
        <div class="stepper"><button type="button" data-dec="${id}" aria-label="Quitar uno">−</button><span>${q}</span><button type="button" data-inc="${id}" aria-label="Agregar uno">+</button></div></div>`;
    }).join("");
    const picks = ["balde-medio-pollo", "cuarto-pecho", "super-piernitas", "alitas", "trio-pierna", "piernitas"].map((id) => byId[id]).filter(Boolean);
    $("[data-quick-picks]").innerHTML = picks.map((m) => `<button type="button" class="qp" data-add="${m.id}"><img src="${m.img}" alt="" width="48" height="48"><span><strong>${esc(m.name)}</strong><small>Bs ${m.price}</small></span></button>`).join("");
    // Upsell: a drink if the order has none
    const up = $("[data-upsell]");
    const hasDrink = cart.has("gaseosa-2l") || cart.has("gaseosa-500");
    const people = [...cart].reduce((s, [id, q]) => s + (byId[id]?.serves || 1) * q, 0);
    const drink = byId[people >= 3 ? "gaseosa-2l" : "gaseosa-500"];
    if (cartCount() && !hasDrink && drink) {
      up.hidden = false;
      up.innerHTML = `<img src="${drink.img}" alt="" width="56" height="56"><p>¿Lo acompañás con una <b>${esc(drink.name)}</b>? Bien fría por <b>Bs ${drink.price}</b>.</p><button type="button" data-add="${drink.id}">Sumar</button>`;
    } else up.hidden = true;
    updateNext();
  }
  $("[data-cart-lines]").addEventListener("click", (e) => {
    const inc = e.target.closest("[data-inc]"), dec = e.target.closest("[data-dec]");
    if (inc) { cart.set(inc.dataset.inc, Math.min(50, cart.get(inc.dataset.inc) + 1)); saveCart(); }
    if (dec) { cart.set(dec.dataset.dec, cart.get(dec.dataset.dec) - 1); saveCart(); }
  });

  // step: details
  const f = (n) => form.elements[n];
  function fillDetails() {
    ["name", "phone", "address"].forEach((k) => { if (!f(k).value && remembered[k]) f(k).value = remembered[k]; });
    $("[data-delivery-only]").hidden = st.mode !== "delivery";
    $("[data-geo-hint]").textContent = userLoc ? "📍 Ubicación compartida: el delivery llega directo a tu pin." : "Si compartís tu ubicación en el paso anterior, el delivery llega directo al pin.";
    toggleChange();
  }
  const toggleChange = () => { $("[data-change-field]").hidden = form.elements.payment.value !== "Efectivo"; };
  $$('input[name="payment"]', form).forEach((r) => r.addEventListener("change", toggleChange));

  function validate() {
    const err = $("[data-form-error]");
    const checks = [
      [f("name"), f("name").value.trim().length >= 2, "Decinos tu nombre."],
      [f("phone"), f("phone").value.replace(/\D/g, "").length >= 7, "Revisá tu número de celular."],
      [f("address"), st.mode !== "delivery" || f("address").value.trim().length >= 5 || !!userLoc, "Necesitamos tu dirección para el delivery."],
    ];
    for (const [el] of checks) el.removeAttribute("aria-invalid");
    const fail = checks.find(([, ok]) => !ok);
    if (fail) { fail[0].setAttribute("aria-invalid", "true"); fail[0].focus(); err.textContent = fail[2]; return false; }
    err.textContent = ""; return true;
  }

  async function submitOrder() {
    if (!validate()) return;
    const payload = {
      mode: st.mode, branchId: st.branch, items: [...cart].map(([id, qty]) => ({ id, qty })),
      name: f("name").value, phone: f("phone").value, address: st.mode === "delivery" ? f("address").value : "",
      lat: st.mode === "delivery" && userLoc ? userLoc.lat : null, lng: st.mode === "delivery" && userLoc ? userLoc.lng : null,
      payment: form.elements.payment.value, change: f("change").value, notes: f("notes").value, source: st.fromChat ? "chat" : "web",
    };
    store.set("solar_customer", { name: payload.name, phone: payload.phone, address: f("address").value });
    nextBtn.disabled = true; nextBtn.textContent = "Enviando…";
    const win = mobile() ? null : window.open("", "_blank");
    try {
      const r = await fetch("/api/order", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "No pudimos enviar el pedido");
      $("[data-done-code]").textContent = data.code;
      $("[data-done-branch]").textContent = data.branch.name;
      $("[data-done-wa]").href = data.whatsappUrl;
      cart.clear(); saveCart(); st.visited.delete("cart");
      go("done");
      track("order_sent", st.branch);
      if (win) win.location.href = data.whatsappUrl;
      else setTimeout(() => { location.href = data.whatsappUrl; }, 900);
    } catch (e) {
      if (win) win.close();
      $("[data-form-error]").textContent = e.message;
      updateNext();
    }
  }

  nextBtn.addEventListener("click", () => {
    if (st.step === "details") return submitOrder();
    st.visited.add(st.step);
    go(firstNeeded(st.step));
  });

  // ------------------------------------------------------------------ branches section
  let map, markers = {}, meMarker;
  function branchItem(b, i) {
    const dir = `https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`;
    return `<li class="branch" data-branch="${b.id}" tabindex="0">
      <img src="${b.img}" alt="Fachada El Solar ${esc(b.name)}" loading="lazy" width="76" height="76">
      <div><h3>${esc(b.name)}</h3><p>${esc(b.zone)}</p>
        <div class="branch__meta"><span>🕚 ${esc(b.hours)}</span>${b.d !== null ? `<span class="branch__dist">${fmtKm(b.d)}</span>` : ""}${userLoc && i === 0 ? '<span class="branch__near">Más cercana</span>' : ""}</div>
        <div class="branch__actions"><button type="button" data-order-branch="${b.id}">Pedir aquí</button><a href="${dir}" target="_blank" rel="noopener">Cómo llegar</a></div>
      </div></li>`;
  }
  function syncBranchList() {
    const list = $("#branch-list"); if (!list) return;
    list.innerHTML = sortedBranches().map(branchItem).join("");
    if (map && userLoc) {
      const L = window.L;
      if (meMarker) meMarker.remove();
      meMarker = L.marker([userLoc.lat, userLoc.lng], { icon: L.divIcon({ className: "", html: '<div class="pin-me"></div>', iconSize: [18, 18] }) }).addTo(map);
      const n = sortedBranches()[0];
      map.flyToBounds(L.latLngBounds([[userLoc.lat, userLoc.lng], [n.lat, n.lng]]).pad(0.6), { duration: 1.2 });
      setActive(n.id, false);
    }
  }
  function setActive(id, fly = true) {
    $$(".branch").forEach((el) => el.classList.toggle("is-active", el.dataset.branch === id));
    Object.entries(markers).forEach(([k, m]) => m.getElement()?.firstElementChild?.classList.toggle("is-active", k === id));
    const b = branchById[id];
    if (map && b && fly) map.flyTo([b.lat, b.lng], 15, { duration: 1 });
    const el = $(`.branch[data-branch="${id}"]`);
    if (el && !fly) el.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }
  function initMap() {
    const L = window.L; if (!L || map) return;
    map = L.map("map", { scrollWheelZoom: false, zoomControl: true, attributionControl: true }).setView([-17.78, -63.17], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    const icon = L.divIcon({ className: "", html: '<div class="pin"><img src="/img/logo.webp" alt=""></div>', iconSize: [44, 44], iconAnchor: [22, 22] });
    BRANCHES.forEach((b, i) => {
      const m = L.marker([b.lat, b.lng], { icon, title: b.name, riseOnHover: true }).addTo(map);
      m.on("click", () => setActive(b.id, false));
      markers[b.id] = m;
      if (!reduced) setTimeout(() => m.getElement()?.animate([{ transform: m.getElement().style.transform + " translateY(-40px)", opacity: 0 }, { transform: m.getElement().style.transform, opacity: 1 }], { duration: 600, easing: "cubic-bezier(.34,1.56,.64,1)" }), i * 70);
    });
    map.fitBounds(L.latLngBounds(BRANCHES.map((b) => [b.lat, b.lng])).pad(0.08));
    if (userLoc) syncBranchList();
  }
  $("#branch-list").addEventListener("click", (e) => {
    const order = e.target.closest("[data-order-branch]");
    if (order) { st.branch = order.dataset.orderBranch; toast(`Sucursal ${branchById[st.branch].name} seleccionada`); openFunnel(); return; }
    if (e.target.closest("a")) return;
    const li = e.target.closest(".branch"); if (li) setActive(li.dataset.branch);
  });
  $("#branch-list").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.classList.contains("branch")) setActive(e.target.dataset.branch); });
  $("[data-locate]").addEventListener("click", async () => {
    try { await locate(); syncBranchList(); const n = sortedBranches()[0]; toast(`La más cercana: ${n.name} (${fmtKm(n.d)})`); } catch (e) { toast(e.message); }
  });

  // ------------------------------------------------------------------ AI receptionist
  const chatEl = $("#chat"), log = $("[data-chat-log]"), chatForm = $("[data-chat-form]");
  const history = store.get("solar_chat", []);
  let busy = false, greeted = false;

  function bubble(role, text) {
    const d = document.createElement("div");
    d.className = `msg msg--${role === "user" ? "user" : "bot"}`;
    d.textContent = text; log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  }
  const strip = (t) => t.replace(/\s*\[\[[^\]]*\]\]/g, "").replace(/\[\[[^\]]*$/, "").replace(/\[$/, "").trim();

  function actionsFor(text) {
    const acts = [];
    for (const m of text.matchAll(/\[\[ADD:([a-z0-9-]+):?(\d+)?\]\]/gi)) { const it = byId[m[1]]; if (it) acts.push({ t: "add", id: it.id, q: Math.min(20, +m[2] || 1) }); }
    for (const m of text.matchAll(/\[\[BRANCH:([a-z0-9-]+)\]\]/gi)) if (branchById[m[1]]) acts.push({ t: "branch", id: m[1] });
    if (/\[\[ORDER\]\]/i.test(text) || acts.some((a) => a.t === "add")) acts.push({ t: "order" });
    return acts.slice(0, 5);
  }
  function renderActions(acts) {
    if (!acts.length) return;
    const wrap = document.createElement("div"); wrap.className = "msg-actions";
    for (const a of acts) {
      const b = document.createElement("button"); b.type = "button";
      if (a.t === "add") { const it = byId[a.id]; b.textContent = `+ ${a.q > 1 ? a.q + "× " : ""}${it.name} · Bs ${it.price * a.q}`; b.onclick = () => { addToCart(a.id, a.q, null, true); b.classList.add("is-done"); b.textContent = `✓ ${it.name} en tu pedido`; b.disabled = true; }; }
      if (a.t === "branch") { const br = branchById[a.id]; b.textContent = `📍 Pedir en ${br.name}`; b.onclick = () => { st.branch = a.id; st.fromChat = true; openFunnel(); }; }
      if (a.t === "order") { b.textContent = "Confirmar pedido →"; b.className = "is-primary"; b.onclick = () => { st.fromChat = true; openFunnel(cartCount() ? "cart" : undefined); }; }
      wrap.appendChild(b);
    }
    log.appendChild(wrap); log.scrollTop = log.scrollHeight;
  }

  async function ask(q) {
    q = q.trim(); if (!q || busy) return;
    busy = true; $(".chat__chips").hidden = true;
    history.push({ role: "user", content: q }); bubble("user", q);
    const typing = document.createElement("div"); typing.className = "msg msg--bot msg--typing"; typing.innerHTML = "<i></i><i></i><i></i>"; log.appendChild(typing); log.scrollTop = log.scrollHeight;
    let raw = "", el = null;
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: history.slice(-12), cart: cartSummary() }) });
      if (!r.ok || !r.body) { const j = await r.json().catch(() => ({})); throw new Error(j.error || "Sol no está disponible ahora."); }
      const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop();
        for (const line of lines) {
          const s = line.trim(); if (!s.startsWith("data:")) continue;
          const p = s.slice(5).trim(); if (p === "[DONE]") continue;
          try { const j = JSON.parse(p); const piece = j.response ?? j.choices?.[0]?.delta?.content ?? ""; if (piece) { raw += piece; if (!el) { typing.remove(); el = bubble("bot", ""); } el.textContent = strip(raw); log.scrollTop = log.scrollHeight; } } catch {}
        }
      }
      if (!raw) throw new Error("Sol se quedó sin palabras. Probá de nuevo 🙂");
      typing.remove();
      history.push({ role: "assistant", content: raw });
      store.set("solar_chat", history.slice(-20));
      renderActions(actionsFor(raw));
    } catch (e) {
      typing.remove(); if (el) el.remove();
      history.pop();
      bubble("bot", e.message + " También podés escribirnos al WhatsApp 757-77707.");
    } finally { busy = false; }
  }

  function openChat() {
    if (funnel.open) closeFunnel();
    body.classList.add("chat-open"); chatEl.setAttribute("aria-hidden", "false");
    $("[data-sol-bubble]").classList.remove("is-on");
    if (!greeted) {
      greeted = true; track("chat_open");
      if (history.length) { history.forEach((m) => bubble(m.role, m.role === "assistant" ? strip(m.content) : m.content)); $(".chat__chips").hidden = true; }
      else bubble("bot", "¡Hola! Soy Sol ☀️ ¿Qué se te antoja hoy? Te ayudo a elegir y armamos tu pedido en un toque.");
    }
    setTimeout(() => chatForm.elements.q.focus(), 300);
  }
  function closeChat() { body.classList.remove("chat-open"); chatEl.setAttribute("aria-hidden", "true"); }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-open-chat]")) openChat(); });
  $("[data-chat-close]").addEventListener("click", closeChat);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && body.classList.contains("chat-open")) closeChat(); });
  chatForm.addEventListener("submit", (e) => { e.preventDefault(); const q = chatForm.elements.q.value; chatForm.elements.q.value = ""; ask(q); });
  $("[data-chat-chips]").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) ask(b.textContent); });
  if (!sessionStorage.getItem("solar_bubble")) setTimeout(() => { if (!body.classList.contains("chat-open") && !funnel.open) { $("[data-sol-bubble]").classList.add("is-on"); sessionStorage.setItem("solar_bubble", "1"); setTimeout(() => $("[data-sol-bubble]").classList.remove("is-on"), 7000); } }, 9000);

  // ------------------------------------------------------------------ status, nav
  const status = $("[data-status]");
  if (status) {
    const n = new Date(), bo = new Date(n.getTime() + n.getTimezoneOffset() * 60000 - 4 * 3600000);
    const mins = bo.getHours() * 60 + bo.getMinutes(), open = mins >= 660 && mins < 1380;
    status.classList.toggle("is-closed", !open);
    $("b", status).textContent = open ? "Abierto ahora" : "Abrimos 11:00";
  }
  const nav = $(".nav"), bar = $(".orderbar");
  let lastY = 0;
  addEventListener("scroll", () => {
    const y = scrollY;
    nav.classList.toggle("is-hidden", y > 300 && y > lastY + 4);
    if (y < lastY - 4) nav.classList.remove("is-hidden");
    bar && bar.classList.toggle("is-shown", y > innerHeight * 0.6);
    body.classList.toggle("scrolled", y > innerHeight * 0.6);
    lastY = y;
  }, { passive: true });
  const yr = $("[data-year]"); if (yr) yr.textContent = new Date().getFullYear();

  // ------------------------------------------------------------------ motion
  // Reveal fallback (used when GSAP is unavailable)
  const io = new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  const observeReveals = () => $$(".reveal:not(.is-in)").forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 80}ms`; io.observe(el); });

  // Hero embers
  function sparks() {
    const c = $(".hero__sparks"); if (!c || reduced) return;
    const ctx = c.getContext("2d"); let w, h, parts = [], run = true;
    const size = () => { const r = devicePixelRatio || 1; w = c.offsetWidth; h = c.offsetHeight; c.width = w * r; c.height = h * r; ctx.setTransform(r, 0, 0, r, 0, 0); };
    size(); addEventListener("resize", size);
    const spawn = () => ({ x: w * (0.45 + Math.random() * 0.55), y: h + 10, r: 1.5 + Math.random() * 3.5, vy: 0.4 + Math.random() * 1.1, vx: -0.3 + Math.random() * 0.6, a: 0.5 + Math.random() * 0.5, hue: 20 + Math.random() * 30 });
    for (let i = 0; i < 46; i++) { const p = spawn(); p.y = Math.random() * h; parts.push(p); }
    new IntersectionObserver(([e]) => { run = e.isIntersecting; if (run) tick(); }).observe(c);
    function tick() {
      if (!run) return;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y -= p.vy; p.x += p.vx + Math.sin(p.y / 40) * 0.3; p.a -= 0.0016;
        if (p.y < -10 || p.a <= 0) Object.assign(p, spawn());
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue},100%,60%,${p.a})`; ctx.fill();
      }
      requestAnimationFrame(tick);
    }
    tick();
  }

  // Pointer parallax on hero layers + magnetic buttons + 3D tilt
  function pointerFx() {
    if (!finePointer || reduced) return;
    const hero = $(".hero"), layers = $$("[data-depth]");
    hero.addEventListener("pointermove", (e) => {
      const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      layers.forEach((l) => { const d = +l.dataset.depth; l.style.transform = `translate3d(${-x * 40 * d}px, ${-y * 40 * d}px, 0)`; });
    });
    hero.addEventListener("pointerleave", () => layers.forEach((l) => (l.style.transform = "")));
    document.addEventListener("pointermove", (e) => {
      const m = e.target.closest?.(".magnetic");
      if (!m) return;
      const r = m.getBoundingClientRect();
      m.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
    });
    document.addEventListener("pointerout", (e) => { const m = e.target.closest?.(".magnetic"); if (m && !m.contains(e.relatedTarget)) m.style.transform = ""; });
    const tilt = (sel) => {
      document.addEventListener("pointermove", (e) => {
        const card = e.target.closest?.(sel); if (!card) return;
        const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${-y * 8}deg) rotateY(${x * 10}deg) translateY(-6px)`;
      });
      document.addEventListener("pointerout", (e) => { const c = e.target.closest?.(sel); if (c && !c.contains(e.relatedTarget)) c.style.transform = ""; });
    };
    tilt(".dish"); tilt(".combo");
  }

  function splitWords(el) {
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            const o = document.createElement("span"); o.className = "split-line";
            const i = document.createElement("span"); i.className = "split-word"; i.textContent = part;
            o.appendChild(i); frag.appendChild(o);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
    };
    walk(el);
    return $$(".split-word", el);
  }

  function gsapFx() {
    const { gsap, ScrollTrigger } = window;
    if (!gsap || !ScrollTrigger || reduced) { observeReveals(); return; }
    gsap.registerPlugin(ScrollTrigger);
    document.documentElement.classList.add("gsap-on");
    $$(".reveal").forEach((el) => el.classList.add("is-in"));

    // Headlines: word-by-word rise
    $$("[data-split]").forEach((el) => {
      gsap.from(splitWords(el), { yPercent: 115, rotate: 6, duration: 1, ease: "power4.out", stagger: 0.07, scrollTrigger: { trigger: el, start: "top 88%" } });
    });

    // Marquee driven by scroll velocity
    const mt = $(".marquee__track");
    if (mt) {
      mt.style.animation = "none";
      const loop = gsap.to(mt, { xPercent: -50, ease: "none", duration: 26, repeat: -1 });
      let dir = 1;
      ScrollTrigger.create({ onUpdate(self) {
        if (self.direction !== dir) { dir = self.direction; }
        gsap.to(loop, { timeScale: dir * Math.min(6, 1 + Math.abs(self.getVelocity()) / 400), duration: 0.3, overwrite: true });
        gsap.to(loop, { timeScale: dir, duration: 1.2, delay: 0.3, overwrite: false });
      } });
    }

    // Hero exit
    gsap.to(".hero__stage", { yPercent: 18, rotate: 6, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
    gsap.to(".hero__copy", { yPercent: -12, opacity: 0.2, ease: "none", scrollTrigger: { trigger: ".hero", start: "40% top", end: "bottom top", scrub: true } });

    // El plato Solar — pinned build
    const tl = gsap.timeline({ scrollTrigger: { trigger: ".plato", start: "top top", end: "+=160%", pin: ".plato__pin", scrub: 0.8, anticipatePin: 1 } });
    tl.from(".plato__img", { scale: 0.35, rotate: -160, opacity: 0, duration: 1.2, ease: "power2.out" })
      .from(".plato__ring", { scale: 0.4, opacity: 0, duration: 0.8 }, "<0.2")
      .from(".plato__label", { opacity: 0, scale: 0.6, y: 40, stagger: 0.35, duration: 0.6, ease: "back.out(2)" }, "-=0.3")
      .to(".plato__img", { rotate: 25, duration: 1.4, ease: "none" }, "<")
      .fromTo(".plato__bg", { xPercent: 5 }, { xPercent: -45, ease: "none", duration: tl.duration() || 3 }, 0);

    // Stats counters
    $$("[data-count]").forEach((el) => {
      const end = +el.dataset.count, suf = el.dataset.suffix || "", o = { v: 0 };
      gsap.to(o, { v: end, duration: 1.6, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 90%" }, onUpdate: () => (el.textContent = Math.round(o.v) + suf) });
    });

    // Cards
    ScrollTrigger.batch(".combo", { start: "top 88%", onEnter: (b) => gsap.from(b, { y: 80, opacity: 0, rotate: 2, stagger: 0.12, duration: 0.9, ease: "power3.out" }) });
    ScrollTrigger.batch(".post", { start: "top 90%", onEnter: (b) => gsap.from(b, { y: 60, opacity: 0, scale: 0.9, stagger: 0.1, duration: 0.8, ease: "back.out(1.6)" }) });
    gsap.from(".stat", { y: 40, opacity: 0, stagger: 0.1, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: ".stats", start: "top 85%" } });

    // Horizontal reel
    const track = $(".reel__track");
    if (track) {
      const dist = () => track.scrollWidth - innerWidth;
      const h = gsap.to(track, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: ".reel", start: "top top", end: () => "+=" + dist(), pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 } });
      $$(".reel__img img").forEach((img) => gsap.fromTo(img, { xPercent: -8 }, { xPercent: 8, ease: "none", scrollTrigger: { trigger: img.closest(".reel__item"), containerAnimation: h, start: "left right", end: "right left", scrub: true } }));
      $$(".reel__item figcaption").forEach((c) => gsap.from(c, { yPercent: 120, opacity: 0, rotate: -4, duration: 0.8, ease: "back.out(2)", scrollTrigger: { trigger: c.closest(".reel__item"), containerAnimation: h, start: "left 70%" } }));
    }

    // Story
    gsap.fromTo(".story__media img", { rotate: -20, scale: 0.8 }, { rotate: 10, scale: 1, ease: "none", scrollTrigger: { trigger: ".story", start: "top bottom", end: "bottom top", scrub: true } });
    gsap.from(".story__facts li", { y: 30, opacity: 0, stagger: 0.12, duration: 0.7, scrollTrigger: { trigger: ".story__facts", start: "top 90%" } });

    // Branches
    gsap.from(".branches__map", { clipPath: "inset(0 100% 0 0 round 32px)", duration: 1.2, ease: "power3.inOut", scrollTrigger: { trigger: ".branches__wrap", start: "top 80%", onEnter: initMap } });
    ScrollTrigger.batch(".branch", { start: "top 95%", onEnter: (b) => gsap.from(b, { x: 40, opacity: 0, stagger: 0.05, duration: 0.6, ease: "power3.out" }) });

    // Footer
    gsap.from(".footer__word", { yPercent: 60, opacity: 0, duration: 1, ease: "power4.out", scrollTrigger: { trigger: ".footer", start: "top 85%" } });

    addEventListener("load", () => ScrollTrigger.refresh());
  }

  // ------------------------------------------------------------------ boot
  async function boot() {
    try {
      const r = await fetch("/api/data");
      const d = await r.json();
      MENU = d.menu; BRANCHES = d.branches; BIZ = d.business;
      byId = Object.fromEntries(MENU.map((m) => [m.id, m]));
      branchById = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));
    } catch { toast("No pudimos cargar el menú. Recargá la página."); }
    renderCombos(); renderMenu("platos"); movePill(); syncBranchList(); saveCart();
    const startFx = () => {
      body.classList.remove("is-loading");
      sparks(); pointerFx(); gsapFx();
      if (!window.gsap || reduced) {
        const mio = new IntersectionObserver(([e]) => { if (e.isIntersecting) { initMap(); mio.disconnect(); } }, { rootMargin: "300px" });
        mio.observe($("#map"));
      }
    };
    const minShow = new Promise((r) => setTimeout(r, reduced ? 0 : 900));
    const loaded = new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r, { once: true })));
    await Promise.race([Promise.all([minShow, loaded]), new Promise((r) => setTimeout(r, 2600))]);
    startFx();
  }
  boot();
})();
