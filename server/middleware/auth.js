const jwt = require('jsonwebtoken');
const { get } = require('../db');
const { JWT_SECRET, loadProviderByUser, loadUserById } = require('../utils');

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Authentication required' });

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.role === 'admin') {
      const admin = get('SELECT * FROM admins WHERE id = ?', [payload.sub]);
      if (!admin) return res.status(401).json({ message: 'Admin no longer exists' });
      req.user = { id: admin.id, name: admin.name, email: admin.email, role: 'admin' };
      req.admin = admin;
      req.provider = null;
      return next();
    }
    const user = loadUserById(payload.sub);
    if (!user) return res.status(401).json({ message: 'User no longer exists' });
    if (user.is_blocked) return res.status(403).json({ message: 'This account is blocked' });
    req.user = user;
    req.provider = user.role === 'provider' ? loadProviderByUser(user.id) : null;
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ message: 'You do not have permission to perform this action' });
    return next();
  };
}

function requireProvider(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Authentication required' });
  if (req.user.role !== 'provider') return res.status(403).json({ message: 'Provider access required' });
  if (!req.provider) return res.status(400).json({ message: 'Provider profile not found' });
  return next();
}

function adminAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Authentication required' });

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.role !== 'admin') return res.status(403).json({ message: 'Admin access required' });
    const admin = get('SELECT * FROM admins WHERE id = ?', [payload.sub]);
    if (!admin) return res.status(401).json({ message: 'Admin no longer exists' });
    req.admin = admin;
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

module.exports = { auth, requireRole, requireProvider, adminAuth };