# Sentinel – Unit Duty Roster, Leave & Equipment Tracker
Non-ML full-stack app. Backend: Node (>=22) + Express + `node:sqlite` (no native deps). Frontend: React + Vite. Ports: API 4100, web 5180.

## Roles
`commander`, `jco` (manages roster/equipment), `soldier` (own data). JWT auth (bcryptjs, jsonwebtoken), header `Authorization: Bearer`.

## API (all JSON, prefix /api)
- POST /auth/login {serviceNo,password} -> {token,user}
- GET /me
- GET/POST /personnel (commander/jco create), PATCH /personnel/:id
- GET /duties?from&to ; POST /duties (jco+) {personnelId,type,date,shift,notes} ; DELETE /duties/:id ; conflict check: same person+date+shift => 409
- GET /leaves (soldier: own; jco/cmdr: all) ; POST /leaves {from,to,reason} ; POST /leaves/:id/decision {approve:boolean,remark} (commander only)
- GET /equipment ; POST /equipment (jco+) ; POST /equipment/:id/issue {personnelId} ; POST /equipment/:id/return ; cannot issue already-issued item (409)
- GET /audit (commander) – append-only log of every mutating action {at,actorId,action,entity,entityId}
- GET /dashboard -> {onDuty,onLeave,pendingLeaves,equipmentIssued,equipmentAvailable}
Seed (npm run seed): commander 1001/pass1234, jco 2001/pass1234, soldiers 3001..3008/pass1234, ~12 equipment items.

## Layout
`server/` (backend + tests via node:test), `web/` (frontend), root `README.md`, `docs/`.
## Rules
Small meaningful commits (conventional style) on your own branch. Do not touch other agents' directories. Fictional data only.
