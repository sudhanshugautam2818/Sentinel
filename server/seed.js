const bcrypt = require('bcryptjs');
const { openDatabase } = require('./db');
const portfolioDemo = process.argv.includes('--portfolio-demo');
if (portfolioDemo && !(process.env.APP_MODE === 'portfolio-demo' && process.env.PORTFOLIO_DEMO === 'true')) {
  throw new Error('Portfolio demo seed requires APP_MODE=portfolio-demo and PORTFOLIO_DEMO=true');
}
if (process.env.NODE_ENV === 'production' && !(portfolioDemo && process.env.APP_MODE === 'portfolio-demo' && process.env.PORTFOLIO_DEMO === 'true')) {
  throw new Error('The development seed is disabled in production; use the explicit isolated portfolio demo setup if intended');
}
const password = portfolioDemo ? process.env.DEMO_PASSWORD : 'pass1234';
if (portfolioDemo && (!password || password.length < 16 || password === 'pass1234')) {
  throw new Error('Set a separate DEMO_PASSWORD of at least 16 characters for portfolio demo seeding');
}
const db = openDatabase();
if (portfolioDemo) {
  const existing = ['personnel','duties','leaves','equipment','audit'].some(table => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n > 0);
  if (existing) throw new Error('Portfolio demo seeding requires a completely empty database');
}
const addPerson = db.prepare('INSERT OR IGNORE INTO personnel(serviceNo,name,rank,unit,role,passwordHash) VALUES (?,?,?,?,?,?)');
const passwordHash = bcrypt.hashSync(password, 12);
const people = [
  ['1001','Sudhanshu Gautam','Captain','Alpha','commander'],
  ['2001','Kabir Sharma','Subedar','Alpha','jco'],
  ...Array.from({length: 8}, (_, i) => [`${3001+i}`, ['Arjun','Dev','Ishan','Kunal','Mohan','Nikhil','Ravi','Samar'][i] + ' Singh', 'Sepoy', 'Alpha', 'soldier'])
];
for (const p of people) addPerson.run(...p, passwordHash);
const addEquipment = db.prepare('INSERT OR IGNORE INTO equipment(name,category,serialNo) VALUES (?,?,?)');
const items = [
  ['Radio Set','Communications'], ['Field Radio','Communications'], ['Binoculars','Optics'], ['Night Vision Device','Optics'],
  ['First Aid Kit','Medical'], ['Trauma Kit','Medical'], ['GPS Unit','Navigation'], ['Compass','Navigation'],
  ['Rifle Sling','Accessories'], ['Helmet','Protective'], ['Body Armour','Protective'], ['Thermal Monocular','Optics']
];
items.forEach(([name, category], i) => addEquipment.run(name, category, `EQ-${String(i+1).padStart(4,'0')}`));
if (portfolioDemo) {
  const idFor = serviceNo => db.prepare('SELECT id FROM personnel WHERE serviceNo=?').get(serviceNo).id;
  const commanderId = idFor('1001');
  const firstSoldierId = idFor('3001');
  const secondSoldierId = idFor('3002');
  const thirdSoldierId = idFor('3003');
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const duty = db.prepare('INSERT INTO duties(personnelId,type,date,shift,notes) VALUES (?,?,?,?,?)');
  duty.run(firstSoldierId, 'Operations room', today, 'Morning', 'Fictional portfolio demo assignment');
  duty.run(secondSoldierId, 'Gate watch', today, 'Evening', 'Fictional portfolio demo assignment');
  db.prepare('INSERT INTO leaves(personnelId,fromDate,toDate,reason,status) VALUES (?,?,?,?,?)')
    .run(thirdSoldierId, tomorrow, tomorrow, 'Fictional personal leave request', 'pending');
  db.prepare("INSERT INTO leaves(personnelId,fromDate,toDate,reason,status,remark,decidedBy,decidedAt) VALUES (?,?,?,?,?,?,?,datetime('now'))")
    .run(firstSoldierId, today, today, 'Fictional family commitment', 'approved', 'Approved for portfolio demo', commanderId);
  db.prepare("UPDATE equipment SET status='issued',issuedTo=?,issuedAt=datetime('now') WHERE serialNo IN ('EQ-0001','EQ-0002')")
    .run(firstSoldierId);
  const event = db.prepare('INSERT INTO audit(actorId,action,entity,entityId) VALUES (?,?,?,?)');
  event.run(commanderId, 'create', 'duty', 1);
  event.run(commanderId, 'create', 'leave', 1);
  event.run(commanderId, 'issue', 'equipment', 1);
}
db.close();
console.log(`Seeded fictional ${portfolioDemo ? 'portfolio demo' : 'development'} records for commander 1001, JCO 2001, soldiers 3001-3008, and 12 equipment items.`);
