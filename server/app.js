const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { openDatabase } = require('./db');

const safeUser = ({ id, serviceNo, name, rank, unit, role }) => ({ id, serviceNo, name, rank, unit, role });
function createLoginLimiter({ limit = 10, windowMs = 15 * 60 * 1000, now = Date.now } = {}) {
  const attempts = new Map();
  let checks = 0;
  return (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const current = now();
    if (++checks % 128 === 0) {
      for (const [address, times] of attempts) {
        const active = times.filter(time => current - time < windowMs);
        if (active.length) attempts.set(address, active);
        else attempts.delete(address);
      }
    }
    const recent = (attempts.get(key) || []).filter(time => current - time < windowMs);
    if (recent.length >= limit) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((windowMs - (current - recent[0])) / 1000))));
      return res.status(429).json({ error: 'Too many login attempts. Try again later.' });
    }
    recent.push(current);
    attempts.set(key, recent);
    next();
  };
}

function createApp(options = {}) {
  const jwtSecret = options.jwtSecret ?? process.env.JWT_SECRET;
  if (!jwtSecret || String(jwtSecret).length < 32) throw new Error('JWT_SECRET must be configured with at least 32 characters');
  const db = options.db || openDatabase();
  const app = express();
  const production = options.production ?? process.env.NODE_ENV === 'production';
  if (production) app.set('trust proxy', 1);
  const loginLimiter = options.loginLimiter || createLoginLimiter(options.loginRateLimit);
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'no-referrer');
    res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.set('X-Permitted-Cross-Domain-Policies', 'none');
    res.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    res.set('Cache-Control', 'no-store');
    if (production) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
  });
  app.use(express.json({ limit: '32kb' }));
  const configuredOrigins = process.env.CORS_ORIGINS?.split(',').map(value => value.trim()).filter(Boolean);
  const allowedOrigins = configuredOrigins || (process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5180', 'http://127.0.0.1:5180']);
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (origin && allowedOrigins.includes(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Vary', 'Origin');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  const api = express.Router();
  const auth = (req, res, next) => {
    const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: 'Authentication required' });
    try {
      const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
      req.user = db.prepare('SELECT id, serviceNo, name, rank, unit, role FROM personnel WHERE id = ? AND active = 1').get(payload.sub);
      if (!req.user) return res.status(401).json({ error: 'Account unavailable' });
      next();
    } catch { return res.status(401).json({ error: 'Invalid or expired token' }); }
  };
  const roles = (...allowed) => (req, res, next) => allowed.includes(req.user.role) ? next() : res.status(403).json({ error: 'Forbidden' });
  const audit = (user, action, entity, entityId) => db.prepare('INSERT INTO audit(actorId, action, entity, entityId) VALUES (?, ?, ?, ?)').run(user.id, action, entity, Number(entityId));
  const bad = (res, message) => res.status(400).json({ error: message });
  const person = id => db.prepare('SELECT id, serviceNo, name, rank, unit, role, active, createdAt FROM personnel WHERE id = ?').get(id);

  api.post('/auth/login', loginLimiter, (req, res) => {
    const { serviceNo, password } = req.body || {};
    if (typeof serviceNo !== 'string' || typeof password !== 'string' || !serviceNo.trim() || !password || serviceNo.length > 40 || password.length > 128) return bad(res, 'Valid serviceNo and password are required');
    if (production && password === 'pass1234') return res.status(401).json({ error: 'Invalid service number or password' });
    const row = db.prepare('SELECT * FROM personnel WHERE serviceNo = ? AND active = 1').get(serviceNo.trim());
    if (!row || !bcrypt.compareSync(password, row.passwordHash)) return res.status(401).json({ error: 'Invalid service number or password' });
    const user = safeUser(row);
    const token = jwt.sign({ sub: row.id }, jwtSecret, { algorithm: 'HS256', expiresIn: '4h' });
    res.json({ token, user });
  });
  api.use(auth);
  api.get('/me', (req, res) => res.json({ user: safeUser(req.user) }));

  api.get('/personnel', roles('commander','jco'), (req, res) => res.json(db.prepare('SELECT id, serviceNo, name, rank, unit, role, active, createdAt FROM personnel ORDER BY id').all()));
  api.post('/personnel', roles('commander','jco'), (req, res) => {
    const { serviceNo, name, rank = 'Soldier', unit = 'Alpha', role = 'soldier', password } = req.body || {};
    if (typeof serviceNo !== 'string' || typeof name !== 'string' || !serviceNo.trim() || !name.trim() || serviceNo.length > 40 || name.length > 100 || typeof rank !== 'string' || rank.length > 60 || typeof unit !== 'string' || unit.length > 80 || !['commander','jco','soldier'].includes(role) || (role !== 'soldier' && req.user.role !== 'commander') || typeof password !== 'string' || password.length < 12 || password.length > 128) return bad(res, 'Provide valid personnel details, an authorized role, and a password of 12–128 characters');
    try {
      const result = db.prepare('INSERT INTO personnel(serviceNo,name,rank,unit,role,passwordHash) VALUES (?,?,?,?,?,?)').run(serviceNo.trim(), name.trim(), rank.trim(), unit.trim(), role, bcrypt.hashSync(password, 10));
      audit(req.user, 'create', 'personnel', result.lastInsertRowid);
      res.status(201).json(person(result.lastInsertRowid));
    } catch (e) { if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'Service number already exists' }); throw e; }
  });
  api.patch('/personnel/:id', roles('commander','jco'), (req, res) => {
    const current = person(req.params.id); if (!current) return res.status(404).json({ error: 'Personnel not found' });
    if (req.user.role !== 'commander' && current.role === 'commander') return res.status(403).json({ error: 'Only commanders can modify commander accounts' });
    const fields = ['name','rank','unit','role','active'];
    const updates = fields.filter(k => req.body?.[k] !== undefined);
    if (!updates.length) return bad(res, 'No editable fields supplied');
    if (req.body.role !== undefined && (!['commander','jco','soldier'].includes(req.body.role) || req.user.role !== 'commander')) return bad(res, 'Only commanders can change personnel roles');
    for (const key of ['name','rank','unit']) if (req.body[key] !== undefined && (typeof req.body[key] !== 'string' || !req.body[key].trim() || req.body[key].length > ({name:100,rank:60,unit:80}[key]))) return bad(res, `Invalid ${key}`);
    if (req.body.active !== undefined && typeof req.body.active !== 'boolean' && ![0,1].includes(req.body.active)) return bad(res, 'active must be a boolean');
    const values = updates.map(k => k === 'active' ? (req.body[k] ? 1 : 0) : String(req.body[k]));
    db.prepare(`UPDATE personnel SET ${updates.map(k => `${k} = ?`).join(', ')} WHERE id = ?`).run(...values, Number(req.params.id));
    audit(req.user, 'update', 'personnel', req.params.id); res.json(person(req.params.id));
  });

  const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0,10) === value;
  api.get('/duties', (req, res) => {
    let sql = `SELECT d.*, p.serviceNo, p.name AS personnelName FROM duties d JOIN personnel p ON p.id=d.personnelId WHERE 1=1`;
    const args = [];
    if (req.query.from) { if (!validDate(req.query.from)) return bad(res, 'from must be a valid YYYY-MM-DD date'); sql += ' AND d.date >= ?'; args.push(req.query.from); }
    if (req.query.to) { if (!validDate(req.query.to)) return bad(res, 'to must be a valid YYYY-MM-DD date'); sql += ' AND d.date <= ?'; args.push(req.query.to); }
    if (req.user.role === 'soldier') { sql += ' AND d.personnelId = ?'; args.push(req.user.id); }
    res.json(db.prepare(sql + ' ORDER BY d.date,d.shift,d.id').all(...args));
  });
  api.post('/duties', roles('commander','jco'), (req, res) => {
    const { personnelId, type, date, shift, notes = '' } = req.body || {};
    if (!Number.isInteger(Number(personnelId)) || !personnelId || typeof type !== 'string' || !type.trim() || type.length > 80 || !validDate(date) || typeof shift !== 'string' || !shift.trim() || shift.length > 40 || typeof notes !== 'string' || notes.length > 500) return bad(res, 'Valid personnelId, type, date, shift and notes are required');
    if (!person(personnelId)) return res.status(404).json({ error: 'Personnel not found' });
    try {
      const r = db.prepare('INSERT INTO duties(personnelId,type,date,shift,notes) VALUES (?,?,?,?,?)').run(Number(personnelId), String(type), String(date), String(shift), String(notes));
      audit(req.user, 'create', 'duty', r.lastInsertRowid); res.status(201).json(db.prepare('SELECT * FROM duties WHERE id=?').get(r.lastInsertRowid));
    } catch (e) { if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'Personnel already has a duty for this date and shift' }); throw e; }
  });
  api.delete('/duties/:id', roles('commander','jco'), (req, res) => {
    const exists = db.prepare('SELECT id FROM duties WHERE id=?').get(req.params.id); if (!exists) return res.status(404).json({ error: 'Duty not found' });
    db.prepare('DELETE FROM duties WHERE id=?').run(req.params.id); audit(req.user, 'delete', 'duty', req.params.id); res.status(204).end();
  });

  api.get('/leaves', (req, res) => {
    const own = req.user.role === 'soldier';
    res.json(db.prepare(`SELECT l.*, p.serviceNo, p.name AS personnelName FROM leaves l JOIN personnel p ON p.id=l.personnelId ${own ? 'WHERE l.personnelId=?' : ''} ORDER BY l.createdAt DESC`).all(...(own ? [req.user.id] : [])));
  });
  api.post('/leaves', (req, res) => {
    const { from, to, reason } = req.body || {};
    if (!validDate(from) || !validDate(to) || from > to || typeof reason !== 'string' || !reason.trim() || reason.length > 1000) return bad(res, 'Valid from, to and reason are required');
    const r = db.prepare('INSERT INTO leaves(personnelId,fromDate,toDate,reason) VALUES (?,?,?,?)').run(req.user.id, String(from), String(to), String(reason));
    audit(req.user, 'create', 'leave', r.lastInsertRowid); res.status(201).json(db.prepare('SELECT * FROM leaves WHERE id=?').get(r.lastInsertRowid));
  });
  api.post('/leaves/:id/decision', roles('commander'), (req, res) => {
    const leave = db.prepare('SELECT * FROM leaves WHERE id=?').get(req.params.id); if (!leave) return res.status(404).json({ error: 'Leave not found' });
    if (leave.status !== 'pending') return res.status(409).json({ error: 'Leave has already been decided' });
    if (typeof req.body?.approve !== 'boolean' || (req.body.remark !== undefined && (typeof req.body.remark !== 'string' || req.body.remark.length > 500))) return bad(res, 'approve must be a boolean and remark must be at most 500 characters');
    db.prepare("UPDATE leaves SET status=?, remark=?, decidedBy=?, decidedAt=datetime('now') WHERE id=?").run(req.body.approve ? 'approved' : 'rejected', String(req.body.remark || ''), req.user.id, leave.id);
    audit(req.user, req.body.approve ? 'approve' : 'reject', 'leave', leave.id); res.json(db.prepare('SELECT * FROM leaves WHERE id=?').get(leave.id));
  });

  api.get('/equipment', (req, res) => res.json(db.prepare('SELECT e.*, p.serviceNo AS issuedToServiceNo, p.name AS issuedToName FROM equipment e LEFT JOIN personnel p ON p.id=e.issuedTo ORDER BY e.id').all()));
  api.post('/equipment', roles('commander','jco'), (req, res) => {
    const { name, category = 'General', serialNo } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.length > 100 || typeof category !== 'string' || !category.trim() || category.length > 60 || typeof serialNo !== 'string' || !serialNo.trim() || serialNo.length > 80) return bad(res, 'Valid name, category and serialNo are required');
    try {
      const r = db.prepare('INSERT INTO equipment(name,category,serialNo) VALUES (?,?,?)').run(String(name), String(category), String(serialNo));
      audit(req.user, 'create', 'equipment', r.lastInsertRowid); res.status(201).json(db.prepare('SELECT * FROM equipment WHERE id=?').get(r.lastInsertRowid));
    } catch (e) { if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'Serial number already exists' }); throw e; }
  });
  api.post('/equipment/:id/issue', roles('commander','jco'), (req, res) => {
    const item = db.prepare('SELECT * FROM equipment WHERE id=?').get(req.params.id); if (!item) return res.status(404).json({ error: 'Equipment not found' });
    if (item.status === 'issued') return res.status(409).json({ error: 'Equipment is already issued' });
    if (!Number.isInteger(Number(req.body?.personnelId)) || !req.body?.personnelId || !person(req.body.personnelId)) return res.status(404).json({ error: 'Personnel not found' });
    db.prepare("UPDATE equipment SET status='issued',issuedTo=?,issuedAt=datetime('now') WHERE id=?").run(Number(req.body.personnelId), item.id);
    audit(req.user, 'issue', 'equipment', item.id); res.json(db.prepare('SELECT * FROM equipment WHERE id=?').get(item.id));
  });
  api.post('/equipment/:id/return', roles('commander','jco'), (req, res) => {
    const item = db.prepare('SELECT * FROM equipment WHERE id=?').get(req.params.id); if (!item) return res.status(404).json({ error: 'Equipment not found' });
    if (item.status !== 'issued') return res.status(409).json({ error: 'Equipment is not issued' });
    db.prepare("UPDATE equipment SET status='available',issuedTo=NULL,issuedAt=NULL WHERE id=?").run(item.id);
    audit(req.user, 'return', 'equipment', item.id); res.json(db.prepare('SELECT * FROM equipment WHERE id=?').get(item.id));
  });
  api.get('/audit', roles('commander'), (req, res) => res.json(db.prepare('SELECT at,actorId,action,entity,entityId FROM audit ORDER BY id DESC').all()));
  api.get('/dashboard', (req, res) => {
    const today = req.query.date || new Date().toISOString().slice(0,10);
    if (!validDate(today)) return bad(res, 'date must be a valid YYYY-MM-DD date');
    const onDuty = db.prepare('SELECT COUNT(DISTINCT personnelId) AS n FROM duties WHERE date=?').get(today).n;
    const onLeave = db.prepare("SELECT COUNT(DISTINCT personnelId) AS n FROM leaves WHERE status='approved' AND fromDate<=? AND toDate>=?").get(today,today).n;
    const pendingLeaves = db.prepare("SELECT COUNT(*) AS n FROM leaves WHERE status='pending'").get().n;
    const equipmentIssued = db.prepare("SELECT COUNT(*) AS n FROM equipment WHERE status='issued'").get().n;
    const equipmentAvailable = db.prepare("SELECT COUNT(*) AS n FROM equipment WHERE status='available'").get().n;
    res.json({ onDuty, onLeave, pendingLeaves, equipmentIssued, equipmentAvailable });
  });
  app.get('/healthz', (req, res) => res.json({ status: 'ok' }));
  app.use('/api', api);
  app.use((err, req, res, next) => {
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large' });
    if (err instanceof SyntaxError && err.status === 400) return res.status(400).json({ error: 'Malformed JSON body' });
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}

module.exports = { createApp, createLoginLimiter };
