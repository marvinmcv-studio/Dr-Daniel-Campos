// Pollos El Solar — interactions
(() => {
  const ORDER = "https://polloelsolar.ola.click";

  // Real menu, prices in Bs (from El Solar's OlaClick ordering page)
  const MENU = {
    platos: [
      ["cuarto-pecho", "Cuarto pecho", "1/4 de pollo broasted (ala y pecho) con papas, arroz tostado y plátano.", 38, "platos/cuarto-pecho"],
      ["cuarto-pierna", "Cuarto pierna", "1/4 de pollo broasted (pierna y contra) con papas, arroz tostado y plátano.", 36, "platos/cuarto-pierna"],
      ["trio-pecho", "Trío pecho", "Pecho, pierna y ala con arroz, papas y plátano frito.", 45, "platos/trio-pecho"],
      ["trio-pierna", "Trío pierna", "Contra, pierna y contra con arroz, papas y plátano frito.", 46, "platos/trio-pierna"],
      ["alitas", "Alitas", "6 alitas crocantes con nuestra receta original y papas fritas.", 44, "platos/alitas"],
      ["piernitas", "Piernitas", "1/4 de pollo en dos piernitas con papas, arroz tostado y plátano.", 28, "platos/piernitas"],
      ["economico-pecho", "Económico pecho", "1/8 de pollo broasted con papas, arroz tostado y plátano.", 28, "platos/economico-pecho"],
      ["economico-ala", "Económico ala", "1/8 de pollo broasted con papas, arroz tostado y plátano.", 27, "platos/economico-ala"],
      ["economico-contra", "Económico contrapierna", "1/8 de pollo broasted con papas, arroz tostado y plátano.", 27, "platos/economico-contrapierna"],
      ["alitas-peque", "Alitas peque", "4 alitas con arroz o papas. Barbacoa, tradicional o picante.", 28, "platos/alitas-peque"],
      ["chicharron-peque", "Chicharrón peque", "4 cortes especiales de pollo con arroz o papas.", 23, "platos/chicharron-peque"],
    ],
    express: [
      ["express-piernita", "Express piernita", "Una piernita + papas.", 18, "platos/express-piernita"],
      ["xpress-ala", "Xpress ala", "Un ala + papas.", 22, "platos/xpress-ala"],
      ["xpress-contra", "Xpress contra", "Una contra + papas.", 22, "platos/xpress-contra"],
      ["xpress-pecho", "Xpress pecho", "Un pecho + papas.", 25, "platos/xpress-pecho"],
    ],
    porciones: [
      ["papas", "Papas fritas", "Porción de papas fritas.", 10, "porciones/porcion-de-papas-fritas"],
      ["arroz", "Arroz tostado", "150 g de nuestra receta única.", 10, "porciones/porcion-de-arroz"],
      ["platano", "Plátano frito", "200 g de plátano frito.", 10, "porciones/porcion-de-platano-frito"],
      ["gaseosa", "Gaseosa 500 ml", "Coca-Cola, Fanta o Sprite.", 10, "bebidas/gaseosas-de-500ml"],
      ["gaseosa", "Gaseosa 2 L", "Coca-Cola, Fanta o Sprite.", 20, "bebidas/gaseosas-de-2lts"],
    ],
  };

  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const grid = document.getElementById("menu-grid");

  function render(cat) {
    grid.innerHTML = MENU[cat].map(([img, name, desc, price, path], i) => `
      <a class="dish" style="--i:${i}" href="${ORDER}/${path}" target="_blank" rel="noopener" aria-label="Pedir ${esc(name)}, Bs ${price}">
        <div class="dish__img"><img src="/img/cut/${img}.webp" alt="" loading="lazy" width="400" height="400"></div>
        <div class="dish__body"><h3>${esc(name)}</h3><p>${esc(desc)}</p></div>
        <div class="dish__foot"><span class="dish__price">Bs ${price}</span><span class="dish__add" aria-hidden="true">+</span></div>
      </a>`).join("");
  }

  const tabs = [...document.querySelectorAll("[data-tab]")];
  tabs.forEach((t) => t.addEventListener("click", () => {
    tabs.forEach((x) => x.setAttribute("aria-selected", String(x === t)));
    render(t.dataset.tab);
  }));
  tabs.forEach((t, i) => t.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    n.focus(); n.click();
  }));
  render("platos");

  // Scroll reveal
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll(".reveal").forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 80}ms`;
    io.observe(el);
  });

  // Open / closed — Santa Cruz is UTC-4, open daily 11:00–22:30
  const status = document.querySelector("[data-status]");
  if (status) {
    const now = new Date();
    const bo = new Date(now.getTime() + now.getTimezoneOffset() * 60000 - 4 * 3600000);
    const mins = bo.getHours() * 60 + bo.getMinutes();
    const open = mins >= 660 && mins < 1350;
    status.classList.toggle("is-closed", !open);
    status.querySelector("b").textContent = open ? "Abierto ahora" : "Abrimos 11:00";
  }

  // Nav hides on scroll down; mobile order bar appears after hero
  const nav = document.querySelector(".nav");
  const bar = document.querySelector(".orderbar");
  let last = 0;
  addEventListener("scroll", () => {
    const y = scrollY;
    nav.classList.toggle("is-hidden", y > 300 && y > last);
    bar && bar.classList.toggle("is-shown", y > innerHeight * 0.7);
    last = y;
  }, { passive: true });

  // Hero parallax
  const food = document.querySelector(".hero__stage");
  if (food && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    addEventListener("scroll", () => {
      if (scrollY < innerHeight) food.style.transform = `translateY(${scrollY * 0.18}px) rotate(${scrollY * 0.02}deg)`;
    }, { passive: true });
  }

  const yr = document.querySelector("[data-year]");
  if (yr) yr.textContent = new Date().getFullYear();
})();
