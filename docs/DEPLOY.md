# Deployment

## Cloudflare Pages (web)

The root `wrangler.toml` configures a Pages static build from `web/dist`. Build the Vite client from `web/` with its package scripts, then deploy the generated static directory from the repository root:

```sh
npm run build --prefix web
npx wrangler pages deploy web/dist --project-name sentinel-duty-tracker
```

Create the Pages project before the first deploy, and set any client-side API origin setting required by the web app to the public HTTPS URL of the API. Client-side Vite variables are public; do not put secrets in them. A Pages deployment publishes only the web client. It does not deploy the Express API or its SQLite database.

## API

Deploy `server/` separately to a Node.js 22+ host. Configure the API to listen on the host-provided `PORT` (with 4100 as the local default), serve `/api`, and use persistent storage for SQLite. Ensure the database path is on a durable volume; an ephemeral filesystem can lose data during restarts or redeployments. Configure a strong JWT signing secret and production CORS origins through the API host's secret/configuration store. Use HTTPS and back up the database.

Run `npm run seed` only for a fresh development database. Do not seed production with the documented sample credentials. Confirm the API is healthy and authenticate with a non-seed account before directing the Pages client to it.

## Smoke check

With the deployed API available, run from the repository root:

```sh
API_ORIGIN=https://api.example.invalid npm run smoke
```

Provide `SMOKE_SERVICE_NO` and `SMOKE_PASSWORD` for a provisioned account with permission to read the dashboard, personnel, duties, leaves, equipment, and audit endpoints. Do not put production passwords in shell history or commit them.
