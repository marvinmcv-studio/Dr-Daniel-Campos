// Single source of truth for the menu, branches and business info.
// Served to the browser at /api/data and given to the AI receptionist,
// so prices and branches never drift between the site, the order funnel
// and the bot. Edit here, then redeploy.

export const BUSINESS = {
  name: "Pollos El Solar",
  slogan: "Sabroso hasta los huesos",
  since: 1983,
  city: "Santa Cruz de la Sierra, Bolivia",
  // Central WhatsApp line ("Betty"), used by the official site's "Pedir ahora".
  // Any branch without its own number routes here; the message names the branch.
  whatsapp: "59175777707",
  hours: "Todos los días, 11:00 a 23:00",
  instagram: "https://www.instagram.com/polloelsolar",
  tiktok: "https://www.tiktok.com/@papasolar",
  facebook: "https://www.facebook.com/polloelsolar",
  olaclick: "https://polloelsolar.ola.click/products",
  payments: ["Efectivo", "QR", "Tarjeta (en sucursal)"],
  // Average commission charged by delivery apps, used only in the owner panel
  // to estimate savings on direct orders. Adjust to the real contract.
  appCommission: 0.25,
};

// Every plate includes papas fritas, arroz tostado y plátano frito unless noted.
export const MENU = [
  // ---- Baldes y combos
  { id: "balde-medio-pollo", cat: "combos", name: "Balde medio pollo", desc: "4 presas (pierna, contra, ala y pecho) + papas + arroz.", price: 64, was: 74, img: "/img/menu/balde-medio-pollo.webp", serves: 2 },
  { id: "balde-x2", cat: "combos", name: "Balde medio pollo ×2", desc: "8 presas + 2 papas + 2 arroces. Para la familia.", price: 112, was: 128, img: "/img/menu/balde-x2.webp", serves: 4 },
  { id: "super-piernitas", cat: "combos", name: "Super piernitas", desc: "6 piernitas + papas + arroz. En caja con logo.", price: 48, was: 64, img: "/img/menu/super-piernitas.webp", serves: 2 },

  // ---- Platos
  { id: "cuarto-pecho", cat: "platos", name: "Cuarto pecho", desc: "1/4 de pollo broasted (ala y pecho) con papas, arroz tostado y plátano.", price: 38, img: "/img/cut/cuarto-pecho.webp" },
  { id: "cuarto-pierna", cat: "platos", name: "Cuarto pierna", desc: "1/4 de pollo broasted (pierna y contra) con papas, arroz tostado y plátano.", price: 36, img: "/img/cut/cuarto-pierna.webp" },
  { id: "trio-pecho", cat: "platos", name: "Trío pecho", desc: "Pecho, pierna y ala con arroz, papas y plátano frito.", price: 45, img: "/img/cut/trio-pecho.webp" },
  { id: "trio-pierna", cat: "platos", name: "Trío pierna", desc: "Contra, pierna y contra con arroz, papas y plátano frito.", price: 46, img: "/img/cut/trio-pierna.webp" },
  { id: "alitas", cat: "platos", name: "Alitas", desc: "6 alitas crocantes con nuestra receta original y papas fritas.", price: 44, img: "/img/cut/alitas.webp" },
  { id: "piernitas", cat: "platos", name: "Piernitas", desc: "1/4 de pollo en dos piernitas con papas, arroz tostado y plátano.", price: 28, img: "/img/cut/piernitas.webp" },
  { id: "economico-pecho", cat: "platos", name: "Económico pecho", desc: "1/8 de pollo broasted con papas, arroz tostado y plátano.", price: 28, img: "/img/cut/economico-pecho.webp" },
  { id: "economico-ala", cat: "platos", name: "Económico ala", desc: "1/8 de pollo broasted con papas, arroz tostado y plátano.", price: 27, img: "/img/cut/economico-ala.webp" },
  { id: "economico-contra", cat: "platos", name: "Económico contrapierna", desc: "1/8 de pollo broasted con papas, arroz tostado y plátano.", price: 27, img: "/img/cut/economico-contra.webp" },
  { id: "alitas-peque", cat: "platos", name: "Alitas peque", desc: "4 alitas con arroz o papas. Barbacoa, tradicional o picante.", price: 28, img: "/img/cut/alitas-peque.webp" },
  { id: "chicharron-peque", cat: "platos", name: "Chicharrón peque", desc: "4 cortes especiales de pollo con arroz o papas.", price: 23, img: "/img/cut/chicharron-peque.webp" },

  // ---- Express
  { id: "express-piernita", cat: "express", name: "Express piernita", desc: "Una piernita + papas.", price: 18, img: "/img/cut/express-piernita.webp" },
  { id: "xpress-ala", cat: "express", name: "Xpress ala", desc: "Un ala + papas.", price: 22, img: "/img/cut/xpress-ala.webp" },
  { id: "xpress-contra", cat: "express", name: "Xpress contra", desc: "Una contra + papas.", price: 22, img: "/img/cut/xpress-contra.webp" },
  { id: "xpress-pecho", cat: "express", name: "Xpress pecho", desc: "Un pecho + papas.", price: 25, img: "/img/cut/xpress-pecho.webp" },

  // ---- Extras y bebidas
  { id: "papas", cat: "extras", name: "Papas fritas", desc: "Porción de papas fritas.", price: 10, img: "/img/cut/papas.webp" },
  { id: "arroz", cat: "extras", name: "Arroz tostado", desc: "150 g de nuestra receta única.", price: 10, img: "/img/cut/arroz.webp" },
  { id: "platano", cat: "extras", name: "Plátano frito", desc: "200 g de plátano frito.", price: 10, img: "/img/cut/platano.webp" },
  { id: "gaseosa-500", cat: "extras", name: "Gaseosa 500 ml", desc: "Coca-Cola, Fanta o Sprite.", price: 10, img: "/img/cut/gaseosa.webp" },
  { id: "gaseosa-2l", cat: "extras", name: "Gaseosa 2 L", desc: "Coca-Cola, Fanta o Sprite.", price: 20, img: "/img/cut/gaseosa.webp" },
];

// Branches and coordinates from polloelsolar.com.bo/sucursales.
// `whatsapp: null` = routes to BUSINESS.whatsapp with the branch named in the
// message. Put each branch's own number here (format 591XXXXXXXX) to send
// orders straight to that store.
export const BRANCHES = [
  { id: "canoto", name: "Cañoto Central", zone: "Av. Cañoto 581 · Centro", lat: -17.7858846, lng: -63.18852322, img: "/img/branches/canoto.webp", hours: "11:00 – 23:00", whatsapp: null, flagship: true },
  { id: "km6", name: "Km 6", zone: "Doble vía La Guardia, km 6", lat: -17.82801742, lng: -63.22696493, img: "/img/branches/km6.webp", hours: "11:30 – 23:30", whatsapp: null, phone: "33553504" },
  { id: "autopia", name: "Autopía", zone: "Zona Autopía", lat: -17.75993864, lng: -63.17467647, img: "/img/branches/autopia.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "isuto", name: "Isuto", zone: "Zona Isuto", lat: -17.75456562, lng: -63.19003958, img: "/img/branches/sucursal-isuto.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "megacenter", name: "Mega Center", zone: "Patio de comidas Mega Center", lat: -17.79844848, lng: -63.17967418, img: "/img/branches/megacenter.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "norte", name: "Solar Norte", zone: "Zona Norte", lat: -17.72128076, lng: -63.16360904, img: "/img/branches/norte.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "villa", name: "Villa 1ro de Mayo", zone: "Villa 1ro de Mayo", lat: -17.79796268, lng: -63.1342715, img: "/img/branches/villa.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "santos-dumont", name: "Santos Dumont", zone: "Av. Santos Dumont", lat: -17.81798848, lng: -63.18329803, img: "/img/branches/santos-dumont.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "pampa", name: "Pampa de la Isla", zone: "Pampa de la Isla", lat: -17.76808821, lng: -63.11347755, img: "/img/branches/pampa.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "cambodromo", name: "Cambódromo", zone: "Zona Cambódromo", lat: -17.74249178, lng: -63.14408395, img: "/img/branches/cambodromo.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "virgen-de-cotoca", name: "Virgen de Cotoca", zone: "Av. Virgen de Cotoca", lat: -17.78148554, lng: -63.1531383, img: "/img/branches/virgen-de-cotoca-exterior.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "plan-3000", name: "Plan 3000", zone: "Plan 3000", lat: -17.82406498, lng: -63.14307901, img: "/img/branches/plan-3000-despacho.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "ventura", name: "Ventura", zone: "Ventura Mall", lat: -17.754025, lng: -63.19938931, img: "/img/branches/sucursal-ventura.webp", hours: "11:00 – 23:00", whatsapp: null },
  { id: "indana", name: "Indana", zone: "Zona Indana", lat: -17.79324028, lng: -63.2054719, img: "/img/branches/indana-solar.webp", hours: "11:00 – 23:00", whatsapp: null },
];

export const menuById = Object.fromEntries(MENU.map((m) => [m.id, m]));
export const branchById = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));
export const branchWhatsapp = (b) => (b && b.whatsapp) || BUSINESS.whatsapp;
