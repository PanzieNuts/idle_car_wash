# Idle Car Wash

An isometric 3D **Idle Car Wash** game where players manage, automate, and upgrade a car wash business to earn rewards—powered by an ad-monetized economy where player progression and payouts are funded by rewarded and in-game advertising.

---

## Core Concept & Monetization Model

### How It Works ("Players Earn While We Earn")
- **Player Loop:**
  - Operate and upgrade a 3D car wash facility (wash bays, reception & store room, automotive display racks, and automated equipment).
  - Earn in-game currency from idle/active car washes, upsells (e.g., brake fluid / detailing products), and daily tasks.
  - Watch **rewarded video ads** to trigger 2x earnings, instant wash completions, offline-earnings multipliers, or bonus reward points.
  - Accumulate redeemable rewards/payouts subject to server-side validation, minimum thresholds, and anti-fraud checks.
- **Platform Revenue (Ads):**
  - **Rewarded Ads:** Opt-in video ads with server-to-server (S2S) postback verification before crediting boosts or reward balances.
  - **Interstitial & Banner Ads:** Placed at natural session transitions (e.g., claiming offline earnings, unlocking new bays).
  - **In-World 3D Placements (Future):** Branded display racks, signage, and sponsored car wash bays inside the 3D floor scene.

---

## Project Structure

```text
idle_car_wash/
├── frontend/          # Vue 3 + TypeScript + Vite + PrimeVue + 3D model-viewer client
├── backend/           # Laravel 13 + Sanctum + Auditing API server
├── README.md          # Project documentation (this file)
├── skills.md          # Reusable domain & technical skills for AI/human contributors
└── agent.md           # Agent architecture, conventions, and workflow guidelines
```

---

## Frontend Architecture (`frontend/`)

### Tech Stack
| Category | Technology |
| --- | --- |
| Framework | Vue 3.5 (`<script setup lang="ts">`) + TypeScript 5.8 |
| Build Tool | Vite 5.4 (`@vitejs/plugin-vue`, `@vitejs/plugin-vue-jsx`) |
| Styling & UI | Tailwind CSS v4 (`@tailwindcss/vite`), PrimeVue 4 (`@primeuix/themes/aura`), PrimeIcons |
| State & Data | Pinia 3, TanStack Vue Query 5, Dexie 4 (IndexedDB for local/offline game state) |
| Networking | Axios (with Bearer token interceptor reading `sessionStorage`) |
| Validation & Utils | Yup, VueUse 13, Moment.js, Chart.js 4 |
| 3D Rendering | `<model-viewer>` v4.0.0 (Web Component for `.glb` scenes) |
| Testing & Quality | Vitest 3, `@vue/test-utils`, ESLint 9, Prettier 3, `vue-tsc` |

### 3D Scene & Assets (`frontend/src/assets/`)
The game's visual centerpiece is rendered using Google's `<model-viewer>` custom element (configured in `vite.config.ts` via `compilerOptions.isCustomElement`):
- `Car Wash Test Floor.glb` — Combined 3D floor scene currently mounted in `SampleModuleView.vue` with camera orbit (`32deg 60deg 43m`), target (`0m 1.4m 0m`), `39deg` FOV, shadows, and loading/error status overlay.
- `Car Wash Bay 1.glb` — Modular car wash bay asset.
- `Isometric Reception and Store Room.glb` — Reception desk and retail store room asset.
- `Brake Fluid Display Rack.glb` — In-store retail display rack prop.

### Source Directory Breakdown (`frontend/src/`)
- **`layouts/`**
  - `HomeLayout.vue` — Full-viewport flex container for main game/app views.
  - `AuthLayout.vue` — Layout for authentication pages (`/login`, forgot password).
  - `RedirectLayout.vue` — Layout for fallback/error routes (`404`, unauthorized).
- **`modules/`**
  - `auth/` — `LoginView.vue`, `ForgotPasswordView.vue`.
  - `sample-module/` — Feature-sliced module pattern used as the blueprint for all game/app modules:
    - `SampleModuleView.vue` (entry view, currently hosts the 3D car wash floor)
    - `components/` (`SampleComponent.vue`)
    - `sample-module.composable.ts` (reusable Vue composition logic)
    - `sample-module.constant.ts` (module constants)
    - `sample-module.service.ts` (Axios API calls)
    - `sample-module.store.ts` (Pinia store)
    - `sample-module.tanstack.ts` (Vue Query hooks & cache keys)
    - `sample-module.type.ts` (TypeScript interfaces/types)
- **`router/`**
  - `index.ts` — Web history router setup + `setupGuards(router)`.
  - `routes.ts` — Route definitions with `meta` (`requiredAuth`, `layout`, `title`). Current routes: `/` (`SampleModuleView`), `/login`, `/sample-module`, and catch-all `NotFoundView`.
  - `guards.ts` — `beforeEach` navigation guard setting `document.title` and enforcing auth rules.
- **`shared/`**
  - `configuration/env.ts` — Typed `VITE_*` environment wrapper (`VITE_APP_NAME`, `VITE_DEBUG`, `VITE_API`, `VITE_API_TIMEOUT`).
  - `configuration/http.ts` — Pre-configured Axios instance.
  - `configuration/interceptors.ts` — Request/response interceptors attaching `Bearer <token>` from `sessionStorage` (`TOKEN_KEY = 'DEFAULT_KEY'`).
  - `constant.ts`, `helper.ts`, `store.ts`, `type.ts` — Shared utilities and global definitions.
- **`views/`**
  - `NotFoundView.vue`, `UnauthorizedView.vue`.

### Frontend Scripts (`frontend/package.json`)
```bash
cd frontend
npm install
npm run dev          # Start Vite dev server
npm run build        # Type-check + production build
npm run preview      # Preview production build
npm run test:unit    # Run Vitest unit tests
npm run type-check   # Run vue-tsc
npm run lint         # Run ESLint with --fix
npm run format       # Format src/ with Prettier
npm run before:push  # Run type-check, lint, and unit tests
```

---

## Backend Architecture (`backend/`)

### Tech Stack
- **PHP:** `^8.3`
- **Framework:** Laravel `^13.8`
- **Authentication:** Laravel Sanctum `^4.0` (API tokens for frontend/mobile clients)
- **Auditing:** `owen-it/laravel-auditing` `^14.0` (critical for tracking player earnings, ad reward postbacks, and payout requests)
- **Dev & QA:** Laravel Pint, Laravel Telescope, Laravel Pail, PHPUnit `^12.5`

### Backend Setup
```bash
cd backend
composer install
cp .env.example .env   # Configure DB, APP_URL, and Sanctum/CORS settings
php artisan key:generate
php artisan migrate
php artisan serve
```
Or use the built-in Composer script:
```bash
cd backend
composer run setup
```
