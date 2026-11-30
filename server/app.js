const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { openDatabase } = require('./db');

const safeUser = ({ id, serviceNo, name, rank, unit, role }) => ({ id, serviceNo, name, rank, unit, role });
function createApp({ db = openDatabase(), jwtSecret = process.env.JWT_SECRET || 'sentinel-development-secret-change-me' } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (origin === 'http://localhost:5180' || origin === 'http://127.0.0.1:5180') {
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
      const payload = jwt.verify(token, jwtSecret);
      req.user = db.prepare('SELECT id, serviceNo, name, rank, unit, role FROM personnel WHERE id = ? AND active = 1').get(payload.sub);
      if (!req.user) return res.status(401).json({ error: 'Account unavailable' });
      next();
    } catch { return res.status(401).json({ error: 'Invalid or expired token' }); }
  };
  const roles = (...allowed) => (req, res, next) => allowed.includes(req.user.role) ? next() : res.status(403).json({ error: 'Forbidden' });
  const audit = (user, action, entity, entityId) => db.prepare('INSERT INTO audit(actorId, action, entity, entityId) VALUES (?, ?, ?, ?)').run(user.id, action, entity, Number(entityId));
  const bad = (res, message) => res.status(400).json({ error: message });
  const person = id => db.prepare('SELECT id, serviceNo, name, rank, unit, role, active, createdAt FROM personnel WHERE id = ?').get(id);

  api.post('/auth/login', (req, res) => {
    const { serviceNo, password } = req.body || {};
    if (!serviceNo || !password) return bad(res, 'serviceNo and password are required');
    const row = db.prepare('SELECT * FROM personnel WHERE serviceNo = ? AND active = 1').get(String(serviceNo));
    if (!row || !bcrypt.compareSync(String(password), row.passwordHash)) return res.status(401).json({ error: 'Invalid service number or password' });
    const user = safeUser(row);
    const token = jwt.sign({ sub: row.id }, jwtSecret, { expiresIn: '12h' });
    res.json({ token, user });
  });
  api.use(auth);
  api.get('/me', (req, res) => res.json({ user: safeUser(req.user) }));

  api.get('/personnel', roles('commander','jco'), (req, res) => res.json(db.prepare('SELECT id, serviceNo, name, rank, unit, role, active, createdAt FROM personnel ORDER BY id').all()));
  api.post('/personnel', roles('commander','jco'), (req, res) => {
    const { serviceNo, name, rank = 'Soldier', unit = 'Alpha', role = 'soldier', password = 'pass1234' } = req.body || {};
    if (!serviceNo || !name || !['commander','jco','soldier'].includes(role)) return bad(res, 'serviceNo, name and a valid role are required');
    try {
      const result = db.prepare('INSERT INTO personnel(serviceNo,name,rank,unit,role,passwordHash) VALUES (?,?,?,?,?,?)').run(String(serviceNo), String(name), String(rank), String(unit), role, bcrypt.hashSync(String(password), 10));
      audit(req.user, 'create', 'personnel', result.lastInsertRowid);
      res.status(201).json(person(result.lastInsertRowid));
    } catch (e) { if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'Service number already exists' }); throw e; }
  });
  api.patch('/personnel/:id', roles('commander','jco'), (req, res) => {
    const current = person(req.params.id); if (!current) return res.status(404).json({ error: 'Personnel not found' });
    const fields = ['name','rank','unit','role','active'];
    const updates = fields.filter(k => req.body?.[k] !== undefined);
    if (!updates.length) return bad(res, 'No editable fields supplied');
    if (req.body.role !== undefined && !['commander','jco','soldier'].includes(req.body.role)) return bad(res, 'Invalid role');
    const values = updates.map(k => k === 'active' ? (req.body[k] ? 1 : 0) : String(req.body[k]));
    db.prepare(`UPDATE personnel SET ${updates.map(k => `${k} = ?`).join(', ')} WHERE id = ?`).run(...values, Number(req.params.id));
    audit(req.user, 'update', 'personnel', req.params.id); res.json(person(req.params.id));
  });

  api.get('/duties', (req, res) => {
    let sql = `SELECT d.*, p.serviceNo, p.name AS personnelName FROM duties d JOIN personnel p ON p.id=d.personnelId WHERE 1=1`;
    const args = [];
    if (req.query.from) { sql += ' AND d.date >= ?'; args.push(req.query.from); }
    if (req.query.to) { sql += ' AND d.date <= ?'; args.push(req.query.to); }
    if (req.user.role === 'soldier') { sql += ' AND d.personnelId = ?'; args.push(req.user.id); }
    res.json(db.prepare(sql + ' ORDER BY d.date,d.shift,d.id').all(...args));
  });
  api.post('/duties', roles('commander','jco'), (req, res) => {
    const { personnelId, type, date, shift, notes = '' } = req.body || {};
    if (!personnelId || !type || !date || !shift) return bad(res, 'personnelId, type, date and shift are required');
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
    if (!from || !to || !reason || String(from) > String(to)) return bad(res, 'Valid from, to and reason are required');
    const r = db.prepare('INSERT INTO leaves(personnelId,fromDate,toDate,reason) VALUES (?,?,?,?)').run(req.user.id, String(from), String(to), String(reason));
    audit(req.user, 'create', 'leave', r.lastInsertRowid); res.status(201).json(db.prepare('SELECT * FROM leaves WHERE id=?').get(r.lastInsertRowid));
  });
  api.post('/leaves/:id/decision', roles('commander'), (req, res) => {
    const leave = db.prepare('SELECT * FROM leaves WHERE id=?').get(req.params.id); if (!leave) return res.status(404).json({ error: 'Leave not found' });
    if (leave.status !== 'pending') return res.status(409).json({ error: 'Leave has already been decided' });
    if (typeof req.body?.approve !== 'boolean') return bad(res, 'approve must be a boolean');
    db.prepare("UPDATE leaves SET status=?, remark=?, decidedBy=?, decidedAt=datetime('now') WHERE id=?").run(req.body.approve ? 'approved' : 'rejected', String(req.body.remark || ''), req.user.id, leave.id);
    audit(req.user, req.body.approve ? 'approve' : 'reject', 'leave', leave.id); res.json(db.prepare('SELECT * FROM leaves WHERE id=?').get(leave.id));
  });

  api.get('/equipment', (req, res) => res.json(db.prepare('SELECT e.*, p.serviceNo AS issuedToServiceNo, p.name AS issuedToName FROM equipment e LEFT JOIN personnel p ON p.id=e.issuedTo ORDER BY e.id').all()));
  api.post('/equipment', roles('commander','jco'), (req, res) => {
    const { name, category = 'General', serialNo } = req.body || {};
    if (!name || !serialNo) return bad(res, 'name and serialNo are required');
    try {
      const r = db.prepare('INSERT INTO equipment(name,category,serialNo) VALUES (?,?,?)').run(String(name), String(category), String(serialNo));
      audit(req.user, 'create', 'equipment', r.lastInsertRowid); res.status(201).json(db.prepare('SELECT * FROM equipment WHERE id=?').get(r.lastInsertRowid));
    } catch (e) { if (String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'Serial number already exists' }); throw e; }
  });
  api.post('/equipment/:id/issue', roles('commander','jco'), (req, res) => {
    const item = db.prepare('SELECT * FROM equipment WHERE id=?').get(req.params.id); if (!item) return res.status(404).json({ error: 'Equipment not found' });
    if (item.status === 'issued') return res.status(409).json({ error: 'Equipment is already issued' });
    if (!req.body?.personnelId || !person(req.body.personnelId)) return res.status(404).json({ error: 'Personnel not found' });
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
    const today = new Date().toISOString().slice(0,10);
    const onDuty = db.prepare('SELECT COUNT(DISTINCT personnelId) AS n FROM duties WHERE date=?').get(today).n;
    const onLeave = db.prepare("SELECT COUNT(DISTINCT personnelId) AS n FROM leaves WHERE status='approved' AND fromDate<=? AND toDate>=?").get(today,today).n;
    const pendingLeaves = db.prepare("SELECT COUNT(*) AS n FROM leaves WHERE status='pending'").get().n;
    const equipmentIssued = db.prepare("SELECT COUNT(*) AS n FROM equipment WHERE status='issued'").get().n;
    const equipmentAvailable = db.prepare("SELECT COUNT(*) AS n FROM equipment WHERE status='available'").get().n;
    res.json({ onDuty, onLeave, pendingLeaves, equipmentIssued, equipmentAvailable });
  });

  app.use('/api', api);
  app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Internal server error' }); });
  return app;
}

module.exports = { createApp };
