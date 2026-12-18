process.env.DB_PATH = process.env.DB_PATH || '/tmp/fixora.db';

const { init, get } = require('../server/db');
const { seedDatabase } = require('../server/seed');
const app = require('../server/server');

let ready;

function ensureReady() {
  if (ready) return ready;
  ready = (async () => {
    init();
    const userCount = get('SELECT COUNT(*) AS count FROM users').count;
    if (userCount === 0) await seedDatabase();
  })();
  return ready;
}

module.exports = async (req, res) => {
  await ensureReady();
  return app(req, res);
};