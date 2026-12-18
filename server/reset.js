const fs = require('fs');
const path = require('path');
const { db, DB_PATH } = require('./db');

try {
  db.close();
} catch (error) {
  // The database may already be closed.
}

for (const file of [DB_PATH, `${DB_PATH}-wal`, `${DB_PATH}-shm`]) {
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

console.log('Demo database deleted. Start the server to reseed with demo accounts.');