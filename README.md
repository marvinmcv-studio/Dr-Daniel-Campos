# Pollos El Solar — sitio web

Sitio de una sola página para **Pollos El Solar**, el pollo broasted de Santa Cruz de la Sierra desde 1983.

**En vivo:** https://pollos-el-solar.marvinmcv.workers.dev

- HTML/CSS/JS estático en `public/` (sin paso de build), servido como Cloudflare Worker con static assets.
- Menú y precios reales de la página de pedidos de OlaClick (`public/app.js`, objeto `MENU`).
- Fotos de producto recortadas con fondo transparente en `public/img/cut/`, posters de promos en `public/img/menu/`, posts de Instagram en `public/img/ig/`.
- Paleta tomada del logo: amarillo sol `#FFC400`, rojo `#E3121B`, naranja `#F7941D`, granate `#5C0A0E`. Tipografía: Anton + Poppins.

## Desarrollo

```bash
npm install
npm run dev      # wrangler dev
npm run deploy   # wrangler deploy
```

Para cambiar precios, editá `MENU` en `public/app.js` y las tarjetas de combos en `public/index.html`.
