# Render deployment

Sentinel is an educational portfolio project. Use only fictional records. The checked-in [`render.yaml`](../render.yaml) Blueprint describes two isolated services: a static Vite frontend and a Node API with its own SQLite disk. It configures a fictional portfolio demo, not a real personnel system. Do not connect it to operational or personal data.

## Before creating services

1. Review `render.yaml` and choose unique Render service names. The example origins assume the names `sentinel-portfolio` and `sentinel-api`; update both `CORS_ORIGINS` and `VITE_API_ORIGIN` if Render assigns different URLs.
2. Connect the repository to Render and select **New > Blueprint**. Review the proposed services, especially the paid API plan and disk, before confirming. This document does not authorize a purchase or deployment.
3. Keep automatic deploys disabled until you are ready to publish changes. The Static Site’s `VITE_API_ORIGIN` is a public build-time setting, not a secret.
4. Use Render-generated `JWT_SECRET` and `DEMO_PASSWORD` values. Never copy them into the repository, a Vite variable, screenshots, or public logs.

## Render service settings

The Blueprint contains the required service commands:

| Service | Root directory | Build command | Start / publish |
| --- | --- | --- | --- |
| `sentinel-api` Node web service | `server` | `npm ci` | `npm start`; health check `/healthz` |
| `sentinel-portfolio` static site | `web` | `npm ci && npm run build` | Publish `dist` |

The API uses Node `24.22.1`, `NODE_ENV=production`, `APP_MODE=portfolio-demo`, `PORTFOLIO_DEMO=true`, `DB_PATH=/var/data/sentinel.sqlite`, exact HTTPS CORS origin, generated JWT secret, and a separate generated demo password. Render supplies `PORT`; Sentinel binds to `0.0.0.0`.

## Initialize a fictional portfolio demo

1. Wait for both services to finish building. Confirm the API health check succeeds and that the frontend can reach the API over HTTPS.
2. Open the API service’s Shell from the Render dashboard and run `npm run seed:portfolio` once. This command only runs in explicit `portfolio-demo` mode and refuses to seed a database that already contains records. It creates only fictional personnel, duties, leave requests, equipment, and audit events and uses the separate `DEMO_PASSWORD`; the demo starts with current-day duty assignments so its On Duty dashboard count is populated.
3. The demo commander service number is `1001`; the password is the generated demo password configured in the API service environment. Keep it private unless you deliberately decide to publish it as a public demo credential. If published, assume anyone can use it and modify the fictional demo data.
4. Verify login, role permissions, dashboard duty counts, leave decisions, equipment issue/return, and audit history. Confirm production rejects the local `pass1234` seed password.
5. To reset the portfolio demo, take a backup if needed, then create a fresh empty disk/database and seed it again. Never reset a database containing real user data.

For a separate non-demo production-mode instance, set `APP_MODE=production`, omit `PORTFOLIO_DEMO` and `DEMO_PASSWORD`, and provision the initial commander through an authorized interactive service shell:

```sh
npm run provision:admin -- 9001 "Fictional Commander" "Captain" "Headquarters"
```

Use a fictional name/service number for this educational project. The command prompts twice for a hidden password, requires 16 or more characters, requires an explicitly configured production environment, and exits unless no commander exists. It is one-time; it does not create a public bootstrap endpoint. Protect Render Shell access as administrator access.

## SQLite persistence and backups

The API disk mounts at `/var/data`; the database path must stay inside that mount. A free Render web service has ephemeral storage and cannot attach a persistent disk. Do not use free API compute for a demo whose records must survive restarts. A static frontend can be free; the API and persistent disk require paid resources.

SQLite on a Render disk is a single-instance arrangement. A disk is attached to one instance, prevents horizontal scaling, and causes a short interruption during redeploys. It is appropriate only for a low-traffic portfolio demo, not a production personnel service. Render creates encrypted daily disk snapshots and retains them for seven days, but these are not an independent backup. Export the SQLite database using SQLite's online backup mechanism to separate protected storage on a schedule, monitor backup success, and test restores. Do not copy a live database file without a consistent backup procedure.

The Render Blueprint attaches a 1 GB persistent SSD to a paid Starter API service; the Static Site is free. Verify current prices and workspace limits in Render before creating resources. Render provides managed TLS/HTTPS for the services. The API adds no-store, framing, content-type, referrer, permissions, content security, and HSTS response headers; the static site adds basic browser security headers in the Blueprint.

## Environment validation and operational limits

Production startup requires:

- `JWT_SECRET`: unique secret with at least 32 characters; use the generated Render value.
- `APP_MODE`: exactly `production` or `portfolio-demo`.
- `PORTFOLIO_DEMO=true` and a separate `DEMO_PASSWORD` (16+ characters) only for the isolated portfolio demo.
- `CORS_ORIGINS`: one or more exact HTTPS origins; wildcard and HTTP origins are rejected.
- `DB_PATH`: absolute path to persistent storage; use `/var/data/sentinel.sqlite` on Render.
- `NODE_ENV=production`.

Login throttling is in process memory (10 attempts per client IP per 15 minutes). Keep the SQLite service at one instance; a multi-instance deployment would need a shared rate-limit store and a managed database. Frontend JWTs live in `sessionStorage` and expire after four hours; this is tab-scoped but still accessible to same-origin script, so this prototype should not hold real personnel data. A higher assurance system should use a reviewed HttpOnly cookie and CSRF strategy.

See [the main deployment guide](DEPLOY.md) and [API contract](CONTRACT.md) for the other deployment and route details.
