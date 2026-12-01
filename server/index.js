const { createApp } = require('./app');
const { openDatabase } = require('./db');
const { validateEnvironment } = require('./config');

validateEnvironment();
const port = Number(process.env.PORT || 4100);
const db = openDatabase();
createApp({ db }).listen(port, '0.0.0.0', () => console.log(`Sentinel API listening on ${port}`));
