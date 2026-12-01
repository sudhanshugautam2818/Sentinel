const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const supertest = require('supertest');
const { openDatabase } = require('../db');
const { createApp } = require('../app');
const { validateEnvironment } = require('../config');
const { provisionAdmin } = require('../provision-admin');

let db, app;
const tokens = {};
async function request(path, { method = 'GET', role, body } = {}) {
  let call = supertest(app)[method.toLowerCase()](`/api${path}`);
  if (role) call = call.set('Authorization', `Bearer ${tokens[role]}`);
  if (body) call = call.send(body);
  return call;
}
before(async () => {
  db = openDatabase(':memory:');
  const insert = db.prepare('INSERT INTO personnel(serviceNo,name,rank,unit,role,passwordHash) VALUES (?,?,?,?,?,?)');
  for (const [n, role] of [['1001','commander'],['2001','jco'],['3001','soldier']]) insert.run(n, `Person ${n}`, 'Rank', 'Alpha', role, bcrypt.hashSync('pass1234', 4));
  app = createApp({ db, jwtSecret: 'test-secret-value-for-isolated-unit-tests-32chars' });
  for (const [role, serviceNo] of [['commander','1001'],['jco','2001'],['soldier','3001']]) {
    const response = await request('/auth/login', { method: 'POST', body: { serviceNo, password: 'pass1234' } });
    assert.equal(response.status, 200); tokens[role] = response.body.token;
  }
});
after(() => db.close());

test('login and authenticated identity; rejects bad credentials and absent token', async () => {
  const bad = await request('/auth/login', { method: 'POST', body: { serviceNo: '1001', password: 'wrong' } });
  assert.equal(bad.status, 401);
  assert.equal((await request('/me')).status, 401);
  const me = await request('/me', { role: 'soldier' });
  assert.equal(me.status, 200); assert.equal(me.body.user.serviceNo, '3001');
});

test('login rate limit and security headers are applied', async () => {
  const limited = createApp({ db, jwtSecret: 'test-secret-value-for-isolated-unit-tests-32chars', loginRateLimit: { limit: 2, windowMs: 60000 } });
  const attempt = () => supertest(limited).post('/api/auth/login').send({ serviceNo: '1001', password: 'incorrect' });
  assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 401);
  const blocked = await attempt();
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers['retry-after'], '60');
  assert.equal(blocked.headers['x-content-type-options'], 'nosniff');
  assert.equal(blocked.headers['x-frame-options'], 'DENY');
  assert.equal(blocked.headers['content-security-policy'], "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  assert.equal(blocked.headers['cache-control'], 'no-store');
});

test('production rejects the legacy demo password even if a seeded hash exists', async () => {
  const productionApp = createApp({ db, jwtSecret: 'test-secret-value-for-isolated-unit-tests-32chars', production: true });
  const response = await supertest(productionApp).post('/api/auth/login').send({ serviceNo: '1001', password: 'pass1234' });
  assert.equal(response.status, 401);
  assert.equal(response.headers['strict-transport-security'], 'max-age=31536000; includeSubDomains');
});

test('production environment requires explicit secure mode, origins, and persistent storage', () => {
  const base = { NODE_ENV: 'production', JWT_SECRET: 'unique-test-secret-value-0123456789-abcd', APP_MODE: 'production', CORS_ORIGINS: 'https://sentinel.example', DB_PATH: '/var/data/sentinel.sqlite' };
  assert.doesNotThrow(() => validateEnvironment(base));
  assert.throws(() => validateEnvironment({ ...base, CORS_ORIGINS: '*' }), /HTTPS origins/);
  assert.throws(() => validateEnvironment({ ...base, CORS_ORIGINS: 'https://sentinel.example/path' }), /HTTPS origins/);
  assert.throws(() => validateEnvironment({ ...base, DB_PATH: 'relative.sqlite' }), /absolute path/);
  assert.throws(() => validateEnvironment({ ...base, JWT_SECRET: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' }), /JWT_SECRET/);
  assert.throws(() => validateEnvironment({ ...base, APP_MODE: '' }), /APP_MODE/);
  assert.doesNotThrow(() => validateEnvironment({ ...base, APP_MODE: 'portfolio-demo', PORTFOLIO_DEMO: 'true', DEMO_PASSWORD: 'fictional-demo-password-2026' }));
  assert.throws(() => validateEnvironment({ ...base, APP_MODE: 'portfolio-demo', PORTFOLIO_DEMO: 'true', DEMO_PASSWORD: 'pass1234' }), /DEMO_PASSWORD/);
});

test('first-admin provisioning creates one commander only with a strong password', () => {
  const fresh = openDatabase(':memory:');
  try {
    assert.throws(() => provisionAdmin(fresh, { serviceNo: '9001', name: 'Fictional Commander', password: 'short' }), /16–128/);
    const id = provisionAdmin(fresh, { serviceNo: '9001', name: 'Fictional Commander', password: 'fictional-strong-password-2026' });
    const created = fresh.prepare('SELECT serviceNo,name,role,passwordHash FROM personnel WHERE id=?').get(id);
    assert.equal(created.serviceNo, '9001');
    assert.equal(created.name, 'Fictional Commander');
    assert.equal(created.role, 'commander');
    assert.equal(bcrypt.compareSync('fictional-strong-password-2026', created.passwordHash), true);
    assert.throws(() => provisionAdmin(fresh, { serviceNo: '9002', name: 'Another Fictional Commander', password: 'fictional-strong-password-2026' }), /one-time only/);
    assert.equal(fresh.prepare("SELECT COUNT(*) AS n FROM personnel WHERE role='commander'").get().n, 1);
  } finally { fresh.close(); }
});

test('dashboard counts duties for the client calendar date and validates it', async () => {
  const assigned = await request('/duties', { method: 'POST', role: 'jco', body: { personnelId: 2, type: 'Guard', date: '2026-12-02', shift: 'PM' } });
  assert.equal(assigned.status, 201);
  const dashboard = await request('/dashboard?date=2026-12-02', { role: 'commander' });
  assert.equal(dashboard.body.onDuty, 1);
  assert.equal((await request('/dashboard?date=2026-02-30', { role: 'commander' })).status, 400);
  assert.equal((await request(`/duties/${assigned.body.id}`, { method: 'DELETE', role: 'jco' })).status, 204);
  assert.equal((await request('/dashboard?date=2026-12-02', { role: 'commander' })).body.onDuty, 0);
});

test('server requires a strong configured JWT secret and prevents JCO privilege escalation', async () => {
  assert.throws(() => createApp({ db, jwtSecret: '' }), /JWT_SECRET/);
  const promoted = await request('/personnel', { method: 'POST', role: 'jco', body: { serviceNo: '4001', name: 'Fictional Person', role: 'commander', password: 'long-demo-password' } });
  assert.equal(promoted.status, 400);
  const peerJco = await request('/personnel', { method: 'POST', role: 'jco', body: { serviceNo: '4003', name: 'Fictional Person', role: 'jco', password: 'long-demo-password' } });
  assert.equal(peerJco.status, 400);
  const granted = await request('/personnel', { method: 'POST', role: 'jco', body: { serviceNo: '4001', name: 'Fictional Person', role: 'soldier', password: 'long-demo-password' } });
  assert.equal(granted.status, 201);
  assert.equal((await request(`/personnel/${granted.body.id}`, { method: 'PATCH', role: 'jco', body: { role: 'jco' } })).status, 400);
});

test('personnel creation requires an explicit strong password', async () => {
  const missing = await request('/personnel', { method: 'POST', role: 'commander', body: { serviceNo: '4002', name: 'Fictional Person' } });
  assert.equal(missing.status, 400);
});

test('soldier RBAC scopes personal lists and rejects management; JCO may create duty', async () => {
  const forbidden = await request('/personnel', { role: 'soldier' }); assert.equal(forbidden.status, 403);
  const duty = await request('/duties', { method: 'POST', role: 'jco', body: { personnelId: 3, type: 'Guard', date: '2026-12-01', shift: 'AM' } });
  assert.equal(duty.status, 201);
  const own = await request('/duties', { role: 'soldier' }); assert.equal(own.body.length, 1);
});

test('duplicate duty slot and repeat equipment issue return 409', async () => {
  const duplicate = await request('/duties', { method: 'POST', role: 'jco', body: { personnelId: 3, type: 'Patrol', date: '2026-12-01', shift: 'AM' } });
  assert.equal(duplicate.status, 409);
  const created = await request('/equipment', { method: 'POST', role: 'jco', body: { name: 'Radio', serialNo: 'R-1' } });
  const item = created.body;
  assert.equal((await request(`/equipment/${item.id}/issue`, { method: 'POST', role: 'jco', body: { personnelId: 3 } })).status, 200);
  assert.equal((await request(`/equipment/${item.id}/issue`, { method: 'POST', role: 'jco', body: { personnelId: 3 } })).status, 409);
  const returned = await request(`/equipment/${item.id}/return`, { method: 'POST', role: 'jco' });
  assert.equal(returned.status, 200);
  assert.equal(returned.body.status, 'available');
  assert.equal((await request(`/equipment/${item.id}/return`, { method: 'POST', role: 'jco' })).status, 409);
});

test('only commander reads audit or decides leave, and every mutation is audited', async () => {
  const leave = await request('/leaves', { method: 'POST', role: 'soldier', body: { from: '2026-12-02', to: '2026-12-03', reason: 'Personal' } });
  assert.equal(leave.status, 201); const { id } = leave.body;
  assert.equal((await request('/audit', { role: 'jco' })).status, 403);
  assert.equal((await request(`/leaves/${id}/decision`, { method: 'POST', role: 'jco', body: { approve: true } })).status, 403);
  assert.equal((await request(`/leaves/${id}/decision`, { method: 'POST', role: 'commander', body: { approve: true, remark: 'Approved' } })).status, 200);
  assert.equal((await request(`/leaves/${id}/decision`, { method: 'POST', role: 'commander', body: { approve: false } })).status, 409);
  const audit = (await request('/audit', { role: 'commander' })).body;
  assert.ok(audit.some(x => x.action === 'create' && x.entity === 'duty'));
  assert.ok(audit.some(x => x.action === 'issue' && x.entity === 'equipment'));
  assert.ok(audit.some(x => x.action === 'approve' && x.entity === 'leave'));
});
