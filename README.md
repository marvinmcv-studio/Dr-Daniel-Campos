# Pollos El Solar: sitio web, pedidos y asistente

Sitio de **Pollos El Solar**, el pollo broasted de Santa Cruz de la Sierra desde 1983.

**En vivo:** https://pollos-el-solar.marvinmcv.workers.dev · **Panel del dueño:** `/panel`

## Qué incluye

- **Pedidos por WhatsApp en 4 pasos** (entrega o retiro → sucursal → pedido → datos). La sucursal más cercana se elige sola con la ubicación del cliente. El servidor recalcula los precios, guarda el pedido con un código (`SOL-1001`…) y abre WhatsApp con el mensaje armado para la sucursal elegida.
- **Sol, la recepcionista con IA** (Workers AI, Llama 3.3 70B). Responde dudas sobre el menú, recomienda platos y arma el pedido con botones (agregar, elegir sucursal, confirmar).
- **Mapa de las 14 sucursales** con distancia, "Cómo llegar" y "Pedir aquí".
- **Panel del dueño** (`/panel`): ventas, ticket promedio, comisiones ahorradas frente a apps de delivery, embudo de conversión, ventas por sucursal, platos más pedidos, horas pico, últimos pedidos, preguntas de los clientes y exportación a CSV.
- **Animaciones** con GSAP: plato fijo que se arma al hacer scroll, galería horizontal, titulares palabra por palabra, parallax y partículas.

## Dónde se cambia cada cosa

| Qué | Archivo |
| --- | --- |
| Menú, precios, combos | `src/data.js` → `MENU` |
| Sucursales, horarios, **número de WhatsApp por sucursal** | `src/data.js` → `BRANCHES` (campo `whatsapp`, ej. `"59170000000"`; si es `null` el pedido va a la línea central con la sucursal indicada) |
| Instrucciones de la recepcionista Sol | `src/prompt.js` → `OWNER_PROMPT` (tiene prioridad sobre las reglas por defecto) |
| Comisión de apps usada en el panel | `src/data.js` → `BUSINESS.appCommission` |

## Arquitectura

- `public/`: HTML/CSS/JS estático, sin paso de build.
- `src/worker.js`: API en `/api/*` (`data`, `order`, `chat`, `event`, `panel/stats`, `panel/orders.csv`).
- Bindings: D1 `DB` (pedidos, eventos, consultas; esquema en `schema.sql`), Workers AI `AI`, rate limit `RATE_LIMITER`, secreto `PANEL_KEY` (clave del panel).

## Desarrollo

```bash
npm install
npx wrangler d1 execute pollos-el-solar --local --file=schema.sql
echo 'PANEL_KEY=dev' > .dev.vars
npm run dev
```

Para desplegar: `npm run deploy`. Para cambiar la clave del panel: `npx wrangler secret put PANEL_KEY`.
