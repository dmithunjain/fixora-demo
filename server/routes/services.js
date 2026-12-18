const express = require('express');
const { get, run } = require('../db');
const { loadServices, loadServiceDetail, serializeService, now, notify } = require('../utils');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

const fail = (res, message, status = 400) => res.status(status).json({ message });

function slugify(title) {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'service';
  let slug = base;
  let suffix = 2;
  while (get('SELECT id FROM services WHERE slug = ?', [slug])) slug = `${base}-${suffix}`;
  return slug;
}

// Public marketplace catalogue
router.get('/', (req, res) => {
  const search = (req.query.search || '').trim();
  const category = (req.query.category || '').trim();
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const { items, total } = loadServices({ search, category, limit, offset });
  res.json({ items: items.map((row) => serializeService(row)), total });
});

router.get('/slug/:slug', (req, res) => {
  const row = get('SELECT * FROM services WHERE slug = ?', [req.params.slug]);
  if (!row || row.approval_status !== 'approved') return res.status(404).json({ message: 'Service not found' });
  res.json({ service: serializeService(row) });
});

router.get('/:id', (req, res) => {
  const row = get('SELECT * FROM services WHERE id = ?', [Number(req.params.id)]);
  if (!row || row.approval_status !== 'approved') return res.status(404).json({ message: 'Service not found' });
  res.json({ service: serializeService(row) });
});

// Provider-submitted services (pending until admin approves)
router.post('/', auth, requireRole('provider'), (req, res) => {
  const body = req.body || {};
  const title = (body.title || '').trim();
  const description = (body.description || '').trim();
  const price = Number(body.price);
  const durationMin = Number(body.duration_min || body.durationMin);

  if (!title) return fail(res, 'Service title is required');
  if (title.length < 3) return fail(res, 'Title must be at least 3 characters');
  if (!body.category_id) return fail(res, 'Category is required');
  if (!get('SELECT id FROM categories WHERE id = ? AND is_active = 1', [body.category_id])) {
    return fail(res, 'Invalid category');
  }
  if (!Number.isFinite(price) || price <= 0) return fail(res, 'Price must be greater than zero');
  if (!Number.isFinite(durationMin) || durationMin <= 0) return fail(res, 'Duration must be greater than zero');

  const result = run(
    `INSERT INTO services
     (category_id, provider_id, title, slug, description, price, duration_min, icon,
      approval_status, featured, rating, review_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, 0, 0, ?)`,
    [
      body.category_id,
      req.provider.id,
      title,
      slugify(title),
      description || null,
      Math.round(price),
      Math.round(durationMin),
      body.icon || 'sparkles',
      now()
    ]
  );

  const service = serializeService(loadServiceDetail(Number(result.lastInsertRowid)), true);
  notify(
    req.provider.user_id,
    'Service submitted for approval',
    `"${title}" is pending admin review before it can be booked.`,
    'service'
  );
  res.status(201).json({ service });
});

router.delete('/:id', auth, requireRole('provider', 'admin'), (req, res) => {
  const service = get('SELECT * FROM services WHERE id = ?', [Number(req.params.id)]);
  if (!service) return fail(res, 'Service not found', 404);
  if (req.user.role === 'provider' && service.provider_id !== req.provider.id) {
    return fail(res, 'You can only delete your own pending services');
  }
  const bookings = get('SELECT COUNT(*) AS count FROM bookings WHERE service_id = ?', [service.id]).count;
  if (bookings > 0) return fail(res, 'Cannot delete a service that has bookings');

  run('DELETE FROM services WHERE id = ?', [service.id]);
  res.json({ message: 'Service deleted' });
});

module.exports = router;