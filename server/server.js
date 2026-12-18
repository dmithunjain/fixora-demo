require('dotenv').config();

if (process.env.VERCEL && !process.env.DB_PATH) {
  process.env.DB_PATH = '/tmp/fixora.db';
}

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { init, get, DB_PATH } = require('./db');
const { seedDatabase } = require('./seed');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const serviceRoutes = require('./routes/services');
const categoryRoutes = require('./routes/categories');
const bookingRoutes = require('./routes/bookings');
const providerRoutes = require('./routes/provider');
const walletRoutes = require('./routes/wallet');
const reviewRoutes = require('./routes/reviews');
const notificationRoutes = require('./routes/notifications');
const adminRoutes = require('./routes/admin');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: 'sqlite', databasePath: DB_PATH, timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/providers', providerRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', (req, res) => res.status(404).json({ message: 'API endpoint not found' }));

const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
});

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  init();
  const userCount = get('SELECT COUNT(*) AS count FROM users').count;
  if (userCount === 0) await seedDatabase();
  app.listen(PORT, () => {
    console.log(`Fixora API running on http://localhost:${PORT}`);
    console.log(`Database: ${DB_PATH}`);
  });
}

module.exports = app;

if (require.main === module) {
  start().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}