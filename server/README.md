# Sentinel API

Express API for the Sentinel duty roster, leave, and equipment tracker. Requires Node.js 22 or newer; uses Node's built-in `node:sqlite` and listens on port 4100 by default.

## Run

```sh
npm install
npm run seed
npm start
```

The seed command is repeatable and creates commander `1001`, JCO `2001`, soldiers `3001`–`3008`, and 12 equipment items. All seeded accounts use password `pass1234`. Use fictional records only.

Set `PORT`, `DB_PATH`, and `JWT_SECRET` in the environment to override the defaults. The development JWT secret should be replaced for any non-local deployment. The SQLite database defaults to `server/data/sentinel.sqlite` and is ignored by git.

## API

All routes return JSON under `/api`. Authenticate with `Authorization: Bearer <token>` after `POST /api/auth/login` using `{ "serviceNo", "password" }`. The login response contains `{ "token", "user }`.

Routes: `GET /me`; `GET,POST /personnel`; `PATCH /personnel/:id`; `GET,POST /duties`; `DELETE /duties/:id`; `GET,POST /leaves`; `POST /leaves/:id/decision`; `GET,POST /equipment`; `POST /equipment/:id/issue`; `POST /equipment/:id/return`; `GET /audit`; `GET /dashboard`.

Commander and JCO can manage personnel, duties, and equipment. Only commanders can decide leave or read audit history. Soldiers see only their own duties and leave; all roles can submit leave requests and view equipment/dashboard. Duplicate duty slots, duplicate serial/service numbers, repeat leave decisions, and issuing an already-issued item return HTTP 409. Mutations append actor, action, entity, and entity ID to the audit log. CORS allows `http://localhost:5180` and `http://127.0.0.1:5180`.

## Tests

```sh
npm test
```

Tests use isolated in-memory SQLite databases and Node's built-in test runner.
