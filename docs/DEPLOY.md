# Deployment

## Cloudflare Pages (web)

The root `wrangler.toml` configures a Pages static build from `web/dist`. Set `VITE_API_ORIGIN` in the Pages build environment to the public HTTPS origin of the API. It is a public URL, never a secret. Build the Vite client from `web/` with its package scripts, then deploy the generated static directory from the repository root:

```sh
npm run build --prefix web
npx wrangler pages deploy web/dist --project-name sentinel-duty-tracker
```

Create the Pages project before the first deploy. Client-side Vite variables are public; do not put secrets in them. A Pages deployment publishes only the web client. It does not deploy the Express API or its SQLite database. Production builds do not allow the local offline demo login.

## API

Deploy `server/` separately to a Node.js 22+ host. Configure the API to listen on the host-provided `PORT` (with 4100 as the local default), serve `/api`, and use persistent storage for SQLite. Ensure the database path is on a durable volume; an ephemeral filesystem can lose data during restarts or redeployments. Configure a unique `JWT_SECRET` of at least 32 characters and comma-separated exact `CORS_ORIGINS` through the API host's secret/configuration store. Startup fails when the JWT secret is missing or too short. Use HTTPS and back up the database. `/healthz` is available for host health checks.

Run `npm run seed` only for a fresh development database. The seed command exits when `NODE_ENV=production`; do not seed any publicly reachable instance with sample credentials. Provision a non-seed commander account with a unique strong password through a trusted process before directing the Pages client to the API. Account creation requires an explicit password of at least 12 characters, and only commanders can grant commander/JCO roles.

This project is a portfolio prototype rather than a hardened personnel system. Before handling real users or sensitive records, add a production-grade account provisioning/recovery workflow, login throttling, a managed durable database, operational backups/monitoring, and a review of browser token storage and deployment headers. Use fictional data for portfolio demonstrations.

## Smoke check

With the deployed API available, run from the repository root:

```sh
API_ORIGIN=https://api.example.invalid npm run smoke
```

Set `SMOKE_SERVICE_NO` and `SMOKE_PASSWORD` explicitly for a provisioned account with permission to read the dashboard, personnel, duties, leaves, equipment, and audit endpoints; the script has no fallback demo credentials. Do not put production passwords in shell history or commit them.
