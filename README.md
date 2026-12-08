# AquaPulse

**Intelligence for every drop.**  
Civic water intelligence, citizen reporting, incident corroboration, and resource planning platform scoped to Jabalpur, Madhya Pradesh, India.

- **Live Deployment**: https://aquapulse.vedansh2233d.workers.dev

---

## Core Capabilities

- **Public & Editorial Landing (`/`, `/explore`, `/research`, `/methodology`, `/privacy`)**: Scroll-reactive stack cards, real glass raindrop backdrop, liquid-glass navigation bar, theme switcher, and an interactive Jabalpur Leaflet explorer backed by local GeoJSON basemap geometry.
- **Pulse Copilot & Citizen Workspace (`/citizen/copilot`, `/citizen/report`, `/citizen/reports`, `/citizen/water-budget`)**: Guided + hosted AI copilot converting plain-language observations into schema-validated drafts with explicit user approval, Aadhaar/ID rejection, offline draft persistence in IndexedDB, and household reserve budgeting.
- **Community Feed (`/community`, `/community/new`, `/community/post/:id`)**: Filterable locality feed with helpful reactions, one-per-account incident confirmation, and moderation controls.
- **Administration & Intelligence (`/admin`, `/admin/localities`, `/admin/incidents`, `/admin/verification`, `/admin/analytics`, `/admin/network`, `/admin/allocation`, `/admin/forecast`)**: Role-scoped locality operations, Recharts analytics with accessible table toggles, pipeline digital twin failure simulator, whole-trip vs equitable tanker allocation solver, and 365-day seasonal ridge regression demand forecasting.

---

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev
```

### Verify & Build

```bash
npm run typecheck
npm test
npm run build
```

### Cloudflare Workers Deployment

Static frontend assets (`./dist`) and the protected `/api/copilot` endpoint (`worker/index.mjs`) deploy together via `wrangler.jsonc`:

```bash
npm run build
npx wrangler deploy
```

Optional environment setup:
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env` (see `supabase/migrations/` for schema and RLS policies). When omitted, AquaPulse runs in isolated Local Demonstration Mode (`VITE_APP_MODE=demo`) with IndexedDB persistence.
- `NVIDIA_API_KEY` configured as a Cloudflare Worker secret for live `/api/copilot` streaming.

---

## Attribution & Data Licence

- `public/maps/jabalpur-basemap.geojson` contains Jabalpur street and water geometry from OpenStreetMap (© OpenStreetMap contributors), distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- `public/vendor/liquid-glass.js` is licensed under the MIT License (see `public/vendor/liquid-glass.LICENSE`).
