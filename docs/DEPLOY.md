# Deployment

For the primary Render setup, follow [Render deployment instructions](RENDER.md) and review the repository Blueprint in `render.yaml`. That configuration is for an isolated fictional portfolio demo with paid SQLite storage; it is not a production personnel system.

Production API startup validates `NODE_ENV`, `APP_MODE`, `JWT_SECRET`, exact HTTPS `CORS_ORIGINS`, and an absolute persistent `DB_PATH`. The local seed is refused in production, and the legacy `pass1234` password cannot authenticate in production. Use the authorized hidden-prompt `npm run provision:admin -- <service-number> <fictional-name>` workflow for a blank `APP_MODE=production` database. For the isolated portfolio demo only, configure `APP_MODE=portfolio-demo`, `PORTFOLIO_DEMO=true`, and a separate 16+ character `DEMO_PASSWORD`, then run `npm run seed:portfolio` against a fresh empty demo database.

## Cloudflare Pages (web)

The root `wrangler.toml` configures a Pages static build from `web/dist`. Set `VITE_API_ORIGIN` in the Pages build environment to the public HTTPS origin of the API. It is a public URL, never a secret. Build the Vite client from `web/` with its package scripts, then deploy the generated static directory from the repository root:

```sh
npm run build --prefix web
npx wrangler pages deploy web/dist --project-name sentinel-duty-tracker
```

Create the Pages project before the first deploy. Client-side Vite variables are public; do not put secrets in them. A Pages deployment publishes only the web client. It does not deploy the Express API or its SQLite database. Production builds do not allow the local offline demo login.

## API smoke check

With an API available, run from the repository root:

```sh
API_ORIGIN=https://api.example.invalid npm run smoke
```

Set `SMOKE_SERVICE_NO` and `SMOKE_PASSWORD` explicitly for a provisioned account with permission to read dashboard, personnel, duties, leaves, equipment, and audit endpoints. The script has no fallback demo credentials. Never put production passwords in shell history or commit them.
