const { createApp } = require('./app');
const { openDatabase } = require('./db');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('Set JWT_SECRET to a unique value of at least 32 characters before starting Sentinel');
}
const port = Number(process.env.PORT || 4100);
const db = openDatabase();
createApp({ db }).listen(port, '0.0.0.0', () => console.log(`Sentinel API listening on ${port}`));
