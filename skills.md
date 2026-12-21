# Project Skills (`skills.md`)

Technical and domain skills required to build, extend, and maintain **Idle Car Wash**.

---

## 1. Vue 3 Feature-Sliced Module Pattern
- **Where:** `frontend/src/modules/<feature>/` (modeled after `sample-module/`)
- **Structure per feature:**
  - `<Feature>View.vue` — Route entry view.
  - `components/` — Feature-local UI components.
  - `<feature>.type.ts` — TypeScript interfaces, DTOs, and game state types.
  - `<feature>.constant.ts` — Static config, upgrade tables, and query keys.
  - `<feature>.service.ts` — Axios calls using `@/shared/configuration/http`.
  - `<feature>.tanstack.ts` — `@tanstack/vue-query` `useQuery` / `useMutation` wrappers.
  - `<feature>.store.ts` — Pinia store for client/session state.
  - `<feature>.composable.ts` — Reusable Vue 3 Composition API logic (timers, game loop, animations).

## 2. 3D Scene & `<model-viewer>` Integration
- **Where:** `frontend/src/assets/*.glb`, `frontend/vite.config.ts`, `SampleModuleView.vue`
- **Capabilities:**
  - Importing `.glb` 3D models via Vite `?url` imports (`Car Wash Test Floor.glb`, `Car Wash Bay 1.glb`, `Isometric Reception and Store Room.glb`, `Brake Fluid Display Rack.glb`).
  - Configuring `compilerOptions.isCustomElement` in `vite.config.ts` for `<model-viewer>`.
  - Managing camera orbit, target, FOV, exposure, shadow intensity, and loading/error fallbacks.
  - Adding interactive hotspots / overlays for bay upgrades, ad boosts, and shop items.

## 3. Idle Game Loop & Local Persistence (Dexie)
- **Where:** `frontend/` (`dexie`, `@vueuse/core`, `pinia`)
- **Capabilities:**
  - Running smooth client-side idle income ticks and progress timers.
  - Persisting offline timestamps and local snapshots in IndexedDB via `dexie`.
  - Reconciling local progress with Laravel backend authoritative state on reconnect/sync.

## 4. Ad Monetization & Rewarded Postbacks
- **Where:** `frontend/` (ad triggers & UI) + `backend/` (verification & ledger)
- **Capabilities:**
  - Integrating rewarded video, interstitial, and banner ad placements at high-engagement moments (2x wash speed, offline earnings multiplier, instant bay cooldown).
  - Implementing Server-to-Server (S2S) ad network postback endpoints in Laravel with signature verification and idempotency keys so rewards are only credited after confirmed ad completion.
  - Enforcing daily caps, cooldowns, and anti-fraud checks before payout eligibility.

## 5. Laravel 13 API, Sanctum & Auditing
- **Where:** `backend/`
- **Capabilities:**
  - Building RESTful JSON endpoints in `routes/api.php` secured by `laravel/sanctum`.
  - Implementing immutable audit trails using `owen-it/laravel-auditing` on user wallets, ad reward events, upgrades, and withdrawal/payout requests.
  - Writing database migrations, seeders, FormRequests, and PHPUnit feature tests (`php artisan test`).
  - Formatting PHP code with Laravel Pint (`./vendor/bin/pint`).

## 6. UI, Styling & Data Visualization
- **Where:** `frontend/src/assets/tailwind/`, `frontend/src/main.ts`
- **Capabilities:**
  - PrimeVue 4 (`Aura` theme preset, `ToastService`, `ConfirmationService`, directives `tooltip`, `ripple`, `keyfilter`, `focustrap`).
  - Tailwind CSS v4 with CSS layer ordering (`theme, base, primevue`).
  - `chart.js` for earnings/analytics dashboards and `yup` for form validation.
