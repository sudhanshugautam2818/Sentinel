# Sentinel API

Express API for the Sentinel duty roster, leave, and equipment tracker. Requires Node.js 22 or newer; uses Node's built-in `node:sqlite` and listens on port 4100 by default.

## Run

```sh
npm install
npm run seed
npm start
```

The seed command is repeatable and creates commander `1001`, JCO `2001`, soldiers `3001`–`3008`, and 12 equipment items. All seeded accounts use password `pass1234`. Use fictional records only.

Set `JWT_SECRET` (at least 32 characters) before starting the API; the server refuses to start without it. Also configure `PORT`, `DB_PATH`, and `CORS_ORIGINS` through the environment. For local use, copy the root `.env.example` to `server/.env`; never commit actual env files. The SQLite database defaults to `server/data/sentinel.sqlite` and is ignored by git. The seed command is disabled when `NODE_ENV=production`.

## API

All routes return JSON under `/api`. Authenticate with `Authorization: Bearer <token>` after `POST /api/auth/login` using `{ "serviceNo", "password" }`. The login response contains `{ "token", "user }`.

Routes: `GET /me`; `GET,POST /personnel`; `PATCH /personnel/:id`; `GET,POST /duties`; `DELETE /duties/:id`; `GET,POST /leaves`; `POST /leaves/:id/decision`; `GET,POST /equipment`; `POST /equipment/:id/issue`; `POST /equipment/:id/return`; `GET /audit`; `GET /dashboard?date=YYYY-MM-DD`; public `GET /healthz`.

Commander and JCO can manage personnel, duties, and equipment. Only commanders can create/change privileged roles or modify commander accounts, decide leave, and read audit history. Personnel creation requires a 12+ character password. Soldiers see only their own duties and leave; all roles can submit leave requests and view equipment/dashboard. Duplicate duty slots, duplicate serial/service numbers, repeat leave decisions, and issuing an already-issued item return HTTP 409. Mutations append actor, action, entity, and entity ID to the audit log. CORS allows localhost development origins by default outside production; production must set exact origins in `CORS_ORIGINS`.

## Tests

```sh
npm test
```

Tests use isolated in-memory SQLite databases and Node's built-in test runner.
