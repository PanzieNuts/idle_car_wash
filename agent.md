# Agent Guidelines (`agent.md`)

Operational rules, architecture conventions, and verification standards for AI agents and contributors working on **Idle Car Wash**.

---

## 1. Workspace Layout
- `frontend/` — Vue 3 + TypeScript + Vite + PrimeVue + Tailwind CSS v4 + `<model-viewer>` client.
- `backend/` — Laravel 13 + PHP 8.3+ + Sanctum + `owen-it/laravel-auditing` API server.
- Always keep frontend and backend concerns separated in their respective directories.

---

## 2. Frontend Rules (`frontend/`)
- **Component Style:** Use `<script setup lang="ts">` with strict TypeScript.
- **Module Pattern:** Place new features under `frontend/src/modules/<feature>/` following `sample-module/` (`View.vue`, `components/`, `*.type.ts`, `*.constant.ts`, `*.service.ts`, `*.tanstack.ts`, `*.store.ts`, `*.composable.ts`).
- **HTTP & Auth:** Always use the shared Axios instance in `src/shared/configuration/http.ts` (which attaches the `sessionStorage` Bearer token via `interceptors.ts`). Do not create ad-hoc `axios.create()` instances.
- **Routing:** Register routes in `src/router/routes.ts` with `meta: { requiredAuth, layout, title }`, matching `AuthLayout`, `HomeLayout`, or `RedirectLayout`.
- **3D Assets:** Keep `.glb` models in `src/assets/` and import with `?url`. Do not remove `isCustomElement: (tag) => tag === 'model-viewer'` from `vite.config.ts`.
- **Verification:** Before concluding frontend changes, run:
  ```bash
  cd frontend
  npm run before:push
  ```

---

## 3. Backend Rules (`backend/`)
- **Server-Authoritative Economy:** Never trust client-supplied currency balances, wash earnings, or ad completion flags. Compute idle/offline earnings and upgrade costs on the server.
- **Ad Revenue & Reward Integrity:**
  - Rewarded ad credits must be backed by server-side verification (S2S postback or signed token) and an idempotency key to prevent replay attacks.
  - Rate-limit reward claim and payout endpoints.
- **Auditing:** Any model that mutates user balances, ad reward credits, or payout requests must implement `OwenIt\Auditing\Contracts\Auditable`.
- **Authentication:** Use Laravel Sanctum (`auth:sanctum`) for protected API routes in `routes/api.php`.
- **Verification:** Before concluding backend changes, run:
  ```bash
  cd backend
  php artisan test
  ./vendor/bin/pint --test
  ```

---

## 4. General Workflow
1. Inspect existing files in the target module before creating new abstractions.
2. Keep changes minimal, typed, and consistent with existing conventions.
3. Never commit `.env` files, API secrets, or ad-network signing keys.
4. Report only verified file paths, symbols, and command outputs actually observed.
