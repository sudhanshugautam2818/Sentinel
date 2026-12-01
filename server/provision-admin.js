const bcrypt = require('bcryptjs');
const { openDatabase } = require('./db');
const { validateEnvironment } = require('./config');

function hiddenPrompt(label) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new Error('Run this command from an interactive secure terminal; password input must not be echoed or piped');
  }
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    let value = '';
    process.stdout.write(label);
    input.setRawMode(true);
    input.resume();
    const finish = result => {
      input.setRawMode(false);
      input.pause();
      input.removeListener('data', onData);
      process.stdout.write('\n');
      resolve(result);
    };
    const onData = chunk => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') { input.setRawMode(false); input.pause(); reject(new Error('Cancelled')); return; }
        if (char === '\r' || char === '\n') return finish(value);
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else if (char >= ' ' && char <= '~') value += char;
      }
    };
    input.on('data', onData);
  });
}

function provisionAdmin(db, { serviceNo, name, rank = 'Commander', unit = 'Headquarters', password }) {
  if (typeof serviceNo !== 'string' || !serviceNo.trim() || serviceNo.length > 40 || typeof name !== 'string' || !name.trim() || name.length > 100 || typeof rank !== 'string' || !rank.trim() || rank.length > 60 || typeof unit !== 'string' || !unit.trim() || unit.length > 80) {
    throw new Error('Provide a service number, name, rank and unit within the allowed lengths');
  }
  if (typeof password !== 'string' || password.length < 16 || password.length > 128) {
    throw new Error('Commander password must be 16–128 characters');
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare("SELECT COUNT(*) AS n FROM personnel WHERE role='commander'").get().n !== 0) {
      throw new Error('A commander already exists; first-admin provisioning is one-time only');
    }
    const result = db.prepare('INSERT INTO personnel(serviceNo,name,rank,unit,role,passwordHash) VALUES (?,?,?,?,?,?)')
      .run(serviceNo.trim(), name.trim(), rank.trim(), unit.trim(), 'commander', bcrypt.hashSync(password, 12));
    db.exec('COMMIT');
    return result.lastInsertRowid;
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch {}
    throw error;
  }
}

async function main() {
  validateEnvironment();
  if (process.env.NODE_ENV !== 'production' || process.env.APP_MODE !== 'production') {
    throw new Error('First-admin provisioning is restricted to an explicitly configured production service');
  }
  const [serviceNo, name, rank = 'Commander', unit = 'Headquarters'] = process.argv.slice(2);
  if (!serviceNo?.trim() || !name?.trim() || serviceNo.length > 40 || name.length > 100 || rank.length > 60 || unit.length > 80) {
    throw new Error('Usage: npm run provision:admin -- <fictional-service-number> <fictional-name> [rank] [unit]');
  }
  const password = await hiddenPrompt('New commander password (hidden): ');
  const confirm = await hiddenPrompt('Confirm commander password (hidden): ');
  if (password !== confirm) throw new Error('Passwords do not match');
  if (password.length < 16 || password.length > 128) throw new Error('Commander password must be 16–128 characters');

  const db = openDatabase();
  try {
    const id = provisionAdmin(db, { serviceNo, name, rank, unit, password });
    console.log(`Provisioned fictional commander account ${serviceNo.trim()} (record ${id}).`);
  } catch (error) {
    throw error;
  } finally {
    db.close();
  }
}

if (require.main === module) main().catch(error => { console.error(`Admin provisioning failed: ${error.message}`); process.exitCode = 1; });

module.exports = { provisionAdmin };
