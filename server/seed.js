const bcrypt = require('bcryptjs');
const { openDatabase } = require('./db');
if (process.env.NODE_ENV === 'production') throw new Error('The demo seed is disabled in production');
const db = openDatabase();
const addPerson = db.prepare('INSERT OR IGNORE INTO personnel(serviceNo,name,rank,unit,role,passwordHash) VALUES (?,?,?,?,?,?)');
const passwordHash = bcrypt.hashSync('pass1234', 10);
const people = [
  ['1001','Aarav Mehta','Captain','Alpha','commander'],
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
db.close();
console.log('Seeded commander 1001, JCO 2001, soldiers 3001-3008, and 12 equipment items.');
