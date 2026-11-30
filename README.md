# Sentinel

Sentinel is a non-ML unit duty roster, leave, and equipment tracker. It uses a Node.js 22+ and Express API with `node:sqlite`, and a React/Vite web client.

```mermaid
flowchart LR
  Commander[Commander]
  JCO[JCO]
  Soldier[Soldier]
  Web[React + Vite web app<br/>port 5180]
  API[Express JSON API<br/>port 4100]
  DB[(SQLite database)]
  Commander --> Web
  JCO --> Web
  Soldier --> Web
  Web -->|Bearer JWT /api| API
  API --> DB
```

## Run locally

Use Node.js 22 or newer. Install the dependencies in `server/` and `web/` using their package manifests, then run `npm run seed` once and `npm run dev` from the repository root. The API listens on port 4100 and Vite on port 5180. `npm test` runs the server's Node test suite. `npm run smoke` checks the API login and read paths; start the API first. Configure `SMOKE_SERVICE_NO`, `SMOKE_PASSWORD`, and optionally `API_ORIGIN` to use a non-default smoke-test account or API host.

Seed credentials are for local development only: commander `1001`, JCO `2001`, and soldiers `3001`–`3008`, all with password `pass1234`. Never reuse these credentials outside a disposable local database.

## Access and security

- **RBAC:** The API enforces `commander`, `jco`, and `soldier` permissions. Soldiers access their own records; JCOs manage roster and equipment; commanders decide leave requests and read audit events. Hiding a control in the web client is not authorization—the server must enforce every permission.
- **Authentication:** Send the JWT from `/api/auth/login` as `Authorization: Bearer <token>`. Keep signing secrets outside source control and use HTTPS for deployed traffic.
- **Password storage:** Store only salted, adaptive password hashes (bcrypt via `bcryptjs`), never plaintext or reversible password data. Seed passwords are disposable examples.
- **Audit:** Record every mutating action in an append-only audit log with timestamp, actor, action, entity, and entity ID. Restrict audit reads to commanders and do not expose an edit/delete API for audit entries.
- **Data:** Use fictional records only. Protect database files and deployment secrets, and avoid logging credentials, JWTs, or sensitive request bodies.

See [the API and role contract](docs/CONTRACT.md), [deployment instructions](docs/DEPLOY.md), and [internship project notes](docs/INTERNSHIP.md).
