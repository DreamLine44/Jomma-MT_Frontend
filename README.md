# Jomma-MT Frontend

A separate React + Vite frontend for the Jomma-MT v1.7.0 backend. The frontend is role-aware for `SUPER_ADMIN`, `ADMIN`, `AGENT`, and `CUSTOMER` accounts.

## Stack

- React 18
- Vite 7
- Node.js 22.12+ or 24+
- Lucide icons
- Responsive custom CSS (no UI framework)
- Fetch-based API client with access-token refresh support

## Run locally

1. Make sure the Jomma-MT backend is running.
2. Install frontend dependencies:

   ```bash
   npm install
   ```

3. For local development, you can leave `VITE_API_BASE_URL` unset or blank. Vite proxies `/api/v1` to `http://127.0.0.1:5000`; set `JOMMA_API_PROXY_TARGET` if your backend listens elsewhere. Production builds require `VITE_API_BASE_URL` to be an exact HTTPS backend origin without `/api/v1`:

   ```env
   VITE_API_BASE_URL=https://api.example.com
   ```

   The frontend appends `/api/v1` automatically. `VITE_API_BASE_URL` is public configuration embedded in the built frontend, not a place for passwords, tokens, or other secrets.

4. Start the frontend:

   ```bash
   npm run dev
   ```

5. Open `http://localhost:5173` for same-computer development. The dev server binds to `localhost` by default. The app allows HTTP only on loopback addresses (`localhost` and `127.0.0.1`); it blocks login and API requests over plain HTTP on LAN/public addresses.

### Secure LAN development

To use the dev server from another device, configure a trusted HTTPS certificate whose subject alternative name matches the hostname or IP address you will open. Do not commit certificate private keys.

In PowerShell, point Vite at the key and certificate before starting it:

```powershell
$env:JOMMA_DEV_TLS_KEY_PATH = 'C:\path\to\dev-key.pem'
$env:JOMMA_DEV_TLS_CERT_PATH = 'C:\path\to\dev-cert.pem'
npm run dev -- --host 0.0.0.0
```

Open the matching `https://` address on the device. Both variables are required; the dev server fails clearly if only one is configured. The backend proxy remains on `http://127.0.0.1:5000` by default, which is loopback-only.

## Backend CORS

For direct cross-origin production API requests, add the deployed frontend origin to the backend's `CORS_ORIGINS` environment variable:

```env
CORS_ORIGINS=https://app.example.com
```

For deployment, serve the frontend and API over HTTPS and set the exact deployed frontend origin in `CORS_ORIGINS`. When building the included Docker image with a separate backend origin, pass that HTTPS origin as `VITE_API_BASE_URL`:

```bash
docker build --build-arg VITE_API_BASE_URL=https://api.example.com -t jomma-mt-frontend .
```

Vite embeds this value into the static bundle at build time; a container runtime environment variable cannot change it afterward. Leave it blank only if the ingress/reverse proxy serving the frontend also routes `/api/v1` to the backend. The included Nginx config serves static assets and does not itself proxy API requests. Do not use a wildcard origin for a production deployment.

## Deploy this service on Railway

Deploy this repository as a separate Railway service using its root `Dockerfile` (not the backend repository). The Docker image builds the Vite bundle and serves it with Nginx. Nginx expands Railway's injected `PORT` at container startup, so do not set a fixed port in Railway. The image defaults to port 80 for local Docker use.

1. Deploy the backend service first, then generate its public HTTPS domain.
2. Create a Railway service from this frontend repository with the repository root as its root directory. Railway detects the capitalized `Dockerfile`.
3. Before the frontend build, add `VITE_API_BASE_URL` to this service's Railway variables and set it to the backend origin only, for example `https://your-backend.up.railway.app` (no trailing path or `/api/v1`). The Dockerfile declares this as a build argument, and Railway makes configured variables available to Docker builds. Realtime activity updates are enabled by default to avoid background polling; the backend also defaults `REALTIME_ENABLED` to `true`. Socket.IO starts with HTTP polling and upgrades to WebSocket when available, so the backend ingress must route `/socket.io/` as well as `/api/v1/` and allow WebSocket upgrades for the upgrade path. Set both realtime values to `false` only if the deployed backend or ingress cannot support Socket.IO, then use the workspace Refresh action when needed. Trigger a new deployment whenever either build-time value changes; changing it only at runtime does not update the compiled bundle.
4. Generate the frontend's public HTTPS domain. Add that exact origin to the backend service's `CORS_ORIGINS` variable and redeploy the backend.
5. In Railway, configure the frontend HTTP healthcheck to request `/`. Confirm the UI loads over HTTPS, can reach the backend, and can sign in. The backend `/health` endpoint should report database readiness.

The frontend is static and needs no database or secret variables. Never put admin credentials, JWT keys, or the MongoDB URI in this service. If Railway does not pass `VITE_API_BASE_URL` into the Docker build, check the build logs and confirm the variable is set for the same environment before rebuilding. The production build fails on a missing or non-HTTPS origin; configure the deployed backend HTTPS origin before building.

## Features

- English and Spanish interface with a persistent language selector, localized date/currency formatting and Spanish receipt PDFs
- Role-aware navigation and dashboard
- Login, session refresh, logout and password-reset request/confirmation
- Transfer creation, review, approval, assignment, acceptance, hold/release/cancel actions and receipt downloads
- Agent wallet balances and funding confirmation/dispute
- Funding creation, cancellation and dispute resolution for administrators
- Payout recording with recipient name/phone confirmation and idempotency key
- Team account creation, account status and administrator permissions
- Wallet adjustments with a reason
- Exchange-rate history and rate creation
- Ledger, audit trail and notifications
- Responsive desktop, tablet and mobile layouts

## Important integration notes

- The UI calls the backend routes as they exist in `Jomma-MT v1.7.0`; it does not introduce new financial rules or bypass backend authorization.
- The backend remains authoritative for all balances, rates, transfer states, reservation checks and payout eligibility.
- API requests are blocked unless both the page and API use HTTPS or loopback. Backend 5xx responses include a reference ID in the sign-in error; match it to the `api_error` entry in the backend console. Proxy connection failures instead direct you to check that the backend is running and `JOMMA_API_PROXY_TARGET` is correct.
- On sign-in, all workspace datasets permitted for the current role load concurrently before the dashboard is shown. Pagination and transfer search then refresh only the affected dataset; identical concurrent GETs are shared, and requests time out after 20 seconds. After a timed-out financial action, refresh and verify its status before trying again.
- The frontend stores access and rotating refresh tokens in `sessionStorage` because the current backend exposes bearer-token responses rather than an HttpOnly cookie session. This reduces persistence across browser restarts but is still accessible to same-origin JavaScript. Before a public production launch, consider moving authentication to Secure, HttpOnly, SameSite cookies and adding CSRF protection on the backend.
- Password recovery is available through the backend reset endpoints and can be delivered through the configured reset webhook. Two-factor authentication, active-session inventory, and session revocation are available from Account Security.
- Customer registration is intentionally not exposed as a public sign-up page; customer accounts can be provisioned through authorized staff until the business chooses a customer onboarding flow.
- A downloaded receipt is informational and is not proof of payout authorization. Agents must verify the live approved transfer before recording payout.
- The language choice is stored locally in the browser and sent as `Accept-Language` for API requests; the backend currently localizes generated PDF receipts while keeping API payload field names and status codes language-independent.

## Build

```bash
npm run build
npm run preview
```

The production build is written to `dist/`.
