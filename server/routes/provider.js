const express = require('express');
const { get, run, all } = require('../db');
const {
  loadProviderByUser,
  loadProviderById,
  loadBooking,
  loadServiceDetail,
  publicProvider,
  getProviderStats,
  ensureWallet,
  providerShare,
  serializeBooking,
  serializeService,
  notify,
  now
} = require('../utils');
const { auth, requireProvider } = require('../middleware/auth');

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

function serializeJob(row) {
  return {
    id: row.id,
    status: row.status,
    date: row.booking_date,
    time_slot: row.time_slot,
    address: row.address,
    city: row.city,
    pincode: row.pincode,
    notes: row.notes,
    work_proof: row.work_proof,
    payment_method: row.payment_method,
    payment_status: row.payment_status,
    provider_earnings: row.provider_earnings,
    created_at: row.created_at,
    service: {
      id: row.service_id,
      title: row.service_title,
      price: row.service_price,
      duration_min: row.duration_min,
      icon: row.service_icon
    },
    customer: {
      id: row.user_id,
      name: row.customer_name,
      phone: row.customer_phone,
      address: row.customer_address,
      city: row.user_city,
      pincode: row.user_pincode
    },
    payment: {
      id: row.payment_id,
      amount: row.payment_amount,
      method: row.payment_method,
      status: row.payment_status
    },
    actions: {
      accept: ['pending', 'confirmed'].includes(row.status),
      start: row.status === 'accepted',
      complete: row.status === 'in_progress'
    }
  };
}

const JOB_SQL = `
SELECT b.*, u.name AS customer_name, u.phone AS customer_phone, u.address AS customer_address,
       u.city AS user_city, u.pincode AS user_pincode,
       s.title AS service_title, s.price AS service_price, s.duration_min, s.icon AS service_icon,
       c.name AS category_name,
       pay.id AS payment_id, pay.amount AS payment_amount
FROM bookings b
JOIN users u ON u.id = b.user_id
JOIN services s ON s.id = b.service_id
JOIN categories c ON c.id = s.category_id
LEFT JOIN payments pay ON pay.booking_id = b.id
WHERE b.provider_id = ?
  AND b.status != 'cancelled'
ORDER BY CASE b.status
           WHEN 'in_progress' THEN 0
           WHEN 'accepted' THEN 1
           WHEN 'confirmed' THEN 2
           WHEN 'pending' THEN 3
           ELSE 4
         END,
         b.booking_date DESC, b.id DESC
`;

router.get('/me', auth, requireProvider, (req, res) => {
  const provider = loadProviderByUser(req.user.id);
  const stats = getProviderStats(provider.id);
  const wallet = ensureWallet(provider.id);
  const services = all(
    `SELECT s.*, c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon, c.color AS category_color
     FROM services s
     JOIN categories c ON c.id = s.category_id
     WHERE s.provider_id = ?
     ORDER BY s.id DESC`,
    [provider.id]
  ).map((row) => serializeService(row, true));

  res.json({
    provider: publicProvider(provider),
    stats,
    wallet: {
      available: wallet.available,
      pending: wallet.pending,
      total_earnings: wallet.total_earnings
    },
    services
  });
});

router.put('/me/kyc', auth, requireProvider, (req, res) => {
  const body = req.body || {};
  const clean = (value) => (value === undefined || value === null ? null : String(value).trim() || null);
  const bankAccount = clean(body.bank_account);
  const bankName = clean(body.bank_name);
  const bankIfsc = clean(body.bank_ifsc);
  const panNumber = clean(body.pan_number);
  const panName = clean(body.pan_name);
  const upiId = clean(body.upi_id);

  if (!bankAccount || !bankName || !bankIfsc) return fail(res, 'Bank account details are incomplete');
  if (!panNumber) return fail(res, 'PAN details are incomplete');
  if (!upiId) return fail(res, 'UPI ID is required');

  run(
    `UPDATE providers
     SET bank_account = ?, bank_name = ?, bank_ifsc = ?, pan_number = ?, pan_name = ?, upi_id = ?,
         bank_verified = 0, pan_verified = 0, upi_verified = 0, verification_status = 'pending'
     WHERE id = ?`,
    [bankAccount, bankName, bankIfsc, panNumber, panName, upiId, req.provider.id]
  );

  notify(
    req.provider.user_id,
    'KYC details updated',
    'Your updated details are pending admin verification.',
    'kyc'
  );
  res.json({
    message: 'KYC details submitted for verification',
    provider: publicProvider(loadProviderById(req.provider.id))
  });
});

router.get('/me/jobs', auth, requireProvider, (req, res) => {
  const rows = all(JOB_SQL, [req.provider.id]);
  res.json({ items: rows.map(serializeJob) });
});

router.put('/me/jobs/:id/status', auth, requireProvider, (req, res) => {
  const action = req.body?.action;
  const booking = get('SELECT * FROM bookings WHERE id = ? AND provider_id = ?', [
    Number(req.params.id),
    req.provider.id
  ]);
  if (!booking) return fail(res, 'Booking not found', 404);

  if (!['accept', 'start', 'complete'].includes(action)) {
    return fail(res, 'Invalid action');
  }

  const payment = get('SELECT * FROM payments WHERE booking_id = ?', [booking.id]);
  const share = booking.provider_earnings || 0;

  try {
    run('BEGIN IMMEDIATE');
    if (action === 'accept') {
      if (!['pending', 'confirmed'].includes(booking.status)) {
        run('ROLLBACK');
        return fail(res, 'This job cannot be accepted right now');
      }
      run('UPDATE bookings SET status = \'accepted\' WHERE id = ?', [booking.id]);
      notify(booking.user_id, 'Job accepted', 'Your job has been accepted by the provider.', 'booking');
    } else if (action === 'start') {
      if (booking.status !== 'accepted') {
        run('ROLLBACK');
        return fail(res, 'Accept the job before starting it');
      }
      run('UPDATE bookings SET status = \'in_progress\' WHERE id = ?', [booking.id]);
      notify(booking.user_id, 'Job started', 'The provider has started the work. Track progress in your bookings.', 'booking');
    } else {
      if (booking.status !== 'in_progress') {
        run('ROLLBACK');
        return fail(res, 'Start the job before completing it');
      }
      if (!payment || (payment.status !== 'paid' && !(payment.method === 'cod' && payment.status === 'pending'))) {
        run('ROLLBACK');
        return fail(res, 'Payment must be completed before the job can be marked complete');
      }
      const workNote = (req.body?.workNote || '').trim() || null;
      if (payment.method === 'cod' && payment.status === 'pending') {
        run(
          "UPDATE payments SET status = 'paid', paid_at = ?, transaction_id = ? WHERE id = ?",
          [now(), `TXN-COD-${Date.now()}`, payment.id]
        );
        run('UPDATE bookings SET payment_status = \'paid\' WHERE id = ?', [booking.id]);
      }
      run('UPDATE bookings SET status = \'completed\', work_proof = ? WHERE id = ?', [workNote, booking.id]);
      ensureWallet(req.provider.id);
      run(
        `UPDATE wallets
         SET pending = MAX(pending - ?, 0),
             available = available + ?,
             total_earnings = total_earnings + ?,
             updated_at = ?
         WHERE provider_id = ?`,
        [share, share, share, now(), req.provider.id]
      );
      notify(booking.user_id, 'Job completed', 'The provider has marked the job complete. You can leave a review now.', 'booking');
    }
    run('COMMIT');
  } catch (error) {
    try {
      run('ROLLBACK');
    } catch (rollbackError) {
      // Ignore rollback errors.
    }
    return fail(res, 'Could not update the job. Please try again.');
  }

res.json({ message: 'Job updated', booking: serializeBooking(loadBooking(booking.id), null, 'admin') });
});

router.get('/me/services', auth, requireProvider, (req, res) => {
  const rows = all(
    `SELECT s.*, c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon, c.color AS category_color
     FROM services s
     JOIN categories c ON c.id = s.category_id
     WHERE s.provider_id = ?
     ORDER BY s.id DESC`,
    [req.provider.id]
  );
  res.json({ items: rows.map((row) => serializeService(row, true)) });
});

router.post('/me/services', auth, requireProvider, (req, res) => {
  const body = req.body || {};
  const title = (body.title || '').trim();
  const price = Number(body.price);
  const durationMin = Number(body.duration_min || body.durationMin);
  if (title.length < 3) return fail(res, 'Service title must be at least 3 characters');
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
      (body.description || '').trim() || null,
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

router.delete('/me/services/:id', auth, requireProvider, (req, res) => {
  const service = get('SELECT * FROM services WHERE id = ? AND provider_id = ?', [
    Number(req.params.id),
    req.provider.id
  ]);
  if (!service) return fail(res, 'Service not found', 404);
  if (service.approval_status !== 'pending') return fail(res, 'Only pending services can be deleted');
  const bookings = get('SELECT COUNT(*) AS count FROM bookings WHERE service_id = ?', [service.id]).count;
  if (bookings > 0) return fail(res, 'Cannot delete a service that has bookings');
  run('DELETE FROM services WHERE id = ?', [service.id]);
  res.json({ message: 'Service deleted' });
});

module.exports = router;