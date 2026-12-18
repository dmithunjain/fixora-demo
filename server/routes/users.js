const express = require('express');
const { get, run } = require('../db');
const { publicUser, publicProvider, loadUserById, loadProviderByUser } = require('../utils');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/me', auth, (req, res) => {
  const user = publicUser(loadUserById(req.user.id));
  const provider = req.user.role === 'provider' ? publicProvider(loadProviderByUser(req.user.id)) : null;
  res.json({ user, provider });
});

router.put('/me', auth, (req, res) => {
  const { name, phone, address, city, pincode } = req.body || {};
  const user = get('SELECT * FROM users WHERE id = ?', [req.user.id]);
  const updatedName = name ? String(name).trim() : user.name;
  const updatedPhone = phone !== undefined ? String(phone).trim() || null : user.phone;
  const updatedAddress = address !== undefined ? String(address).trim() || null : user.address;
  const updatedCity = city !== undefined ? String(city).trim() || null : user.city;
  const updatedPincode = pincode !== undefined ? String(pincode).trim() || null : user.pincode;

  if (!updatedName) return res.status(400).json({ message: 'Name cannot be empty' });
  run(
    'UPDATE users SET name = ?, phone = ?, address = ?, city = ?, pincode = ? WHERE id = ?',
    [updatedName, updatedPhone, updatedAddress, updatedCity, updatedPincode, req.user.id]
  );

  const updated = publicUser(loadUserById(req.user.id));
  const provider = req.user.role === 'provider' ? publicProvider(loadProviderByUser(req.user.id)) : null;
  res.json({ user: updated, provider });
});

module.exports = router;