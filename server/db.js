const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function openDatabase(filename = process.env.DB_PATH || path.join(__dirname, 'data', 'sentinel.sqlite')) {
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS personnel (
      id INTEGER PRIMARY KEY, serviceNo TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      rank TEXT NOT NULL DEFAULT 'Soldier', unit TEXT NOT NULL DEFAULT 'Alpha',
      role TEXT NOT NULL CHECK(role IN ('commander','jco','soldier')),
      passwordHash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS duties (
      id INTEGER PRIMARY KEY, personnelId INTEGER NOT NULL REFERENCES personnel(id),
      type TEXT NOT NULL, date TEXT NOT NULL, shift TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(personnelId, date, shift)
    );
    CREATE TABLE IF NOT EXISTS leaves (
      id INTEGER PRIMARY KEY, personnelId INTEGER NOT NULL REFERENCES personnel(id),
      fromDate TEXT NOT NULL, toDate TEXT NOT NULL, reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
      remark TEXT NOT NULL DEFAULT '', decidedBy INTEGER REFERENCES personnel(id),
      decidedAt TEXT, createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS equipment (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'General',
      serialNo TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'available'
        CHECK(status IN ('available','issued')),
      issuedTo INTEGER REFERENCES personnel(id), issuedAt TEXT, createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS audit (
      id INTEGER PRIMARY KEY, at TEXT NOT NULL DEFAULT (datetime('now')),
      actorId INTEGER NOT NULL REFERENCES personnel(id), action TEXT NOT NULL,
      entity TEXT NOT NULL, entityId INTEGER NOT NULL
    );
  `);
  return db;
}

module.exports = { openDatabase };
