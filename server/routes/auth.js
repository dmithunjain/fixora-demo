const express = require('express');
const bcrypt = require('bcryptjs');
const { get, run } = require('../db');
const {
  signToken,
  publicUser,
  publicProvider,
  loadUserById,
  loadProviderByUser,
  notify
} = require('../utils');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

const fail = (res, message, status = 400) => res.status(status).json({ message });

router.post('/register', (req, res) => {
  const body = req.body || {};
  const role = body.role === 'provider' ? 'provider' : 'customer';
  const name = (body.name || '').trim();
  const email = (body.email || '').trim().toLowerCase();
  const phone = (body.phone || '').trim();
  const password = body.password || '';

  if (!name || !email || !password) return fail(res, 'Name, email and password are required');
  if (password.length < 6) return fail(res, 'Password must be at least 6 characters');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 'Enter a valid email address');
  if (get('SELECT id FROM users WHERE email = ?', [email])) return fail(res, 'Email is already registered', 409);

  if (role === 'provider') {
    if (!(body.business_name || '').trim()) return fail(res, 'Business name is required');
    if (!body.category_id) return fail(res, 'Service category is required');
    if (!(body.city || '').trim() || !(body.pincode || '').trim()) return fail(res, 'City and pincode are required');
    if (!get('SELECT id FROM categories WHERE id = ? AND is_active = 1', [body.category_id])) {
      return fail(res, 'Invalid service category');
    }
  }

  const userInfo = run(
    `INSERT INTO users (name, email, phone, password_hash, role, address, city, pincode, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      email,
      phone || null,
      bcrypt.hashSync(password, 10),
      role,
      (body.address || '').trim() || null,
      (body.city || '').trim() || null,
      (body.pincode || '').trim() || null,
      new Date().toISOString()
    ]
  );
  const userId = Number(userInfo.lastInsertRowid);

  let provider = null;
  if (role === 'provider') {
    const providerInfo = run(
      `INSERT INTO providers
       (user_id, business_name, category_id, experience, city, pincode, bio, service_area, is_approved, verification_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending', ?)`,
      [
        userId,
        body.business_name.trim(),
        body.category_id,
        Number(body.experience) || 0,
        body.city.trim(),
        body.pincode.trim(),
        (body.bio || '').trim() || null,
        (body.service_area || '').trim() || null,
        new Date().toISOString()
      ]
    );
    provider = publicProvider(loadProviderByUser(userId));
    if (providerInfo) {
      notify(
        userId,
        'Provider profile submitted',
        'Your profile is waiting for admin verification. You can update your KYC details while you wait.',
        'provider'
      );
    }
  }

  const user = publicUser(loadUserById(userId));
  const token = signToken(loadUserById(userId));
  return res.status(201).json({ token, user, provider });
});

router.post('/login', (req, res) => {
  const email = (req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password || '';
  const row = get('SELECT * FROM users WHERE email = ?', [email]);
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return fail(res, 'Invalid email or password', 401);
  }
  if (row.is_blocked) return fail(res, 'This account is blocked. Contact support.', 403);

  const user = publicUser(row);
  const provider = row.role === 'provider' ? publicProvider(loadProviderByUser(row.id)) : null;
  const token = signToken(row);
  return res.json({ token, user, provider });
});

router.get('/me', auth, (req, res) => {
    if (req.user.role === 'admin') {
      return res.json({ user: req.user, provider: null });
    }
    const user = publicUser(loadUserById(req.user.id));
    const provider = req.user.role === 'provider' ? publicProvider(loadProviderByUser(req.user.id)) : null;
    res.json({ user, provider });
  });

router.put('/password', auth, (req, res) => {
  const currentPassword = req.body?.currentPassword || '';
  const newPassword = req.body?.newPassword || '';
  const row = get('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!bcrypt.compareSync(currentPassword, row.password_hash)) {
    return fail(res, 'Current password is incorrect', 403);
  }
  if (newPassword.length < 6) return fail(res, 'New password must be at least 6 characters');
  run('UPDATE users SET password_hash = ? WHERE id = ?', [bcrypt.hashSync(newPassword, 10), req.user.id]);
  notify(req.user.id, 'Password updated', 'Your password was changed successfully.', 'account');
  res.json({ message: 'Password updated successfully' });
});

module.exports = router;