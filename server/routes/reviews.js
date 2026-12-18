const express = require('express');
const { all, get, run } = require('../db');
const { notify, now } = require('../utils');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();
const fail = (res, message, status = 400) => res.status(status).json({ message });

router.post('/', auth, requireRole('customer'), (req, res) => {
  const bookingId = Number(req.body?.bookingId);
  const rating = Number(req.body?.rating);
  const title = (req.body?.title || '').trim();
  const comment = (req.body?.comment || '').trim();

  if (!Number.isFinite(bookingId)) return fail(res, 'Select a valid booking');
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail(res, 'Rating must be between 1 and 5');
  if (!title) return fail(res, 'Add a short title for your review');

  const booking = get('SELECT * FROM bookings WHERE id = ?', [bookingId]);
  if (!booking || booking.user_id !== req.user.id) return fail(res, 'Booking not found', 404);
  if (booking.status !== 'completed') return fail(res, 'You can review only completed jobs');
  if (get('SELECT id FROM reviews WHERE booking_id = ?', [bookingId])) {
    return fail(res, 'You have already reviewed this booking', 409);
  }

  const info = run(
    'INSERT INTO reviews (booking_id, user_id, provider_id, service_id, rating, title, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [bookingId, req.user.id, booking.provider_id, booking.service_id, rating, title, comment || null, now()]
  );

  const aggregates = get('SELECT ROUND(AVG(rating), 1) AS rating, COUNT(*) AS count FROM reviews WHERE service_id = ?', [
    booking.service_id
  ]);
  run('UPDATE services SET rating = ?, review_count = ? WHERE id = ?', [
    aggregates.rating,
    aggregates.count,
    booking.service_id
  ]);

  notify(
    get('SELECT user_id FROM providers WHERE id = ?', [booking.provider_id]).user_id,
    'New review received',
    `You received a ${rating}-star review for a completed job.`,
    'review'
  );

  res.status(201).json({ message: 'Review submitted', reviewId: Number(info.lastInsertRowid) });
});

router.get('/service/:serviceId', auth, (req, res) => {
  const rows = all(
    `SELECT r.*, u.name AS user_name
     FROM reviews r
     JOIN users u ON u.id = r.user_id
     WHERE r.service_id = ?
     ORDER BY r.id DESC`,
    [Number(req.params.serviceId)]
  );
  res.json({
    items: rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      title: row.title,
      comment: row.comment,
      created_at: row.created_at,
      user: { id: row.user_id, name: row.user_name }
    }))
  });
});

module.exports = router;