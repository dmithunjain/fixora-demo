const express = require('express');
const { all, get, run } = require('../db');
const {
  loadBooking,
  serializeBooking,
  providerShare,
  makeUpiQr,
  ensureWallet,
  notify,
  now,
  todayISO,
  transaction
} = require('../utils');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();
const fail = (res, message, status = 400) => res.status(status).json({ message });

const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && value >= todayISO(0);

function findProviderForService(service) {
  if (service.provider_id) {
    const preferred = get(
      `SELECT p.*, u.is_blocked FROM providers p
       JOIN users u ON u.id = p.user_id
       WHERE p.id = ? AND p.is_approved = 1 AND u.is_blocked = 0`,
      [service.provider_id]
    );
    if (preferred) return preferred;
  }
  return (
    get(
      `SELECT p.id FROM providers p
       JOIN users u ON u.id = p.user_id
       WHERE p.category_id = ? AND p.is_approved = 1 AND u.is_blocked = 0
       ORDER BY p.id
       LIMIT 1`,
      [service.category_id]
    ) || null
  );
}

router.post('/', auth, requireRole('customer'), async (req, res) => {
  const body = req.body || {};
  const serviceId = Number(body.serviceId);
  const date = body.date;
  const timeSlot = (body.timeSlot || '').trim();
  const address = (body.address || '').trim();
  const city = (body.city || '').trim();
  const pincode = (body.pincode || '').trim();
  const notes = (body.notes || '').trim();
  const paymentMethod = body.paymentMethod;

  if (!Number.isFinite(serviceId)) return fail(res, 'Select a valid service');
  if (!validDate(date)) return fail(res, 'Choose a booking date today or in the future');
  if (!timeSlot) return fail(res, 'Choose a time slot');
  if (!address) return fail(res, 'Delivery address is required');
  if (!city || !pincode) return fail(res, 'City and pincode are required');
  if (!['upi', 'card', 'cod'].includes(paymentMethod)) return fail(res, 'Choose a valid payment method');

  const service = get('SELECT * FROM services WHERE id = ? AND approval_status = \'approved\'', [serviceId]);
  if (!service) return fail(res, 'This service is not available for booking', 404);

  const provider = findProviderForService(service);
  const providerId = provider ? provider.id : null;
  const earnings = providerId ? providerShare(service.price) : 0;
  const createdAt = now();

  const bookingInfo = run(
    `INSERT INTO bookings
     (user_id, service_id, provider_id, address, city, pincode, booking_date, time_slot, notes,
      status, payment_method, payment_status, provider_earnings, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 'pending', ?, ?)`,
    [
      req.user.id,
      service.id,
      providerId,
      address,
      city,
      pincode,
      date,
      timeSlot,
      notes || null,
      paymentMethod,
      earnings,
      createdAt
    ]
  );
  const bookingId = Number(bookingInfo.lastInsertRowid);

  const qrData =
    paymentMethod === 'upi'
      ? await makeUpiQr(service.price, provider?.upi_id || 'demo@fixora', `${service.title} booking`)
      : null;

  run(
    `INSERT INTO payments
     (booking_id, user_id, provider_id, amount, method, qr_data, status, transaction_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', NULL, ?)`,
    [bookingId, req.user.id, providerId, service.price, paymentMethod, qrData, createdAt]
  );

  notify(
    req.user.id,
    'Booking request created',
    `${service.title} on ${date} (${timeSlot}). ${paymentMethod === 'cod' ? 'You will pay the provider on completion.' : 'Complete your payment to confirm the booking.'}`,
    'booking'
  );
  if (providerId) {
    notify(
      provider.user_id,
      'New booking request',
      `${service.title} for ${date} (${timeSlot}). Review and accept the job in your portal.`,
      'booking'
    );
  }

  res.status(201).json({ booking: serializeBooking(loadBooking(bookingId), req.user.id, 'customer') });
});

router.get('/me', auth, requireRole('customer'), (req, res) => {
  const rows = all(
    'SELECT id FROM bookings WHERE user_id = ? ORDER BY id DESC',
    [req.user.id]
  );
  res.json({ items: rows.map((row) => serializeBooking(loadBooking(row.id), req.user.id, 'customer')) });
});

router.get('/:id', auth, (req, res) => {
  const booking = loadBooking(Number(req.params.id));
  if (!booking) return fail(res, 'Booking not found', 404);
  const isCustomer = booking.user_id === req.user.id;
  const isProvider = req.user.role === 'provider' && booking.provider_id === req.provider.id;
  if (!isCustomer && !isProvider) return res.status(403).json({ message: 'You do not have access to this booking' });
  res.json({ booking: serializeBooking(booking, req.user.id, req.user.role) });
});

router.post('/:id/pay', auth, requireRole('customer'), async (req, res) => {
  const booking = get('SELECT * FROM bookings WHERE id = ? AND user_id = ?', [
    Number(req.params.id),
    req.user.id
  ]);
  if (!booking) return fail(res, 'Booking not found', 404);
  const payment = get('SELECT * FROM payments WHERE booking_id = ?', [booking.id]);
  if (!payment) return fail(res, 'Payment not found');
  if (payment.status !== 'pending') return fail(res, 'This payment has already been completed');
  if (!['pending', 'confirmed', 'accepted'].includes(booking.status)) {
    return fail(res, 'This booking cannot be paid right now');
  }
  if (booking.payment_method !== payment.method) return fail(res, 'Payment method does not match this booking');
  if (!['upi', 'card'].includes(booking.payment_method)) {
    return fail(res, 'Cash on service is settled when the provider completes the job');
  }

  if (booking.payment_method === 'card') {
    const card = req.body?.card || {};
    const number = String(card.number || '').replace(/\s+/g, '');
    if (
      !/^\d{16}$/.test(number) ||
      !(card.name || '').trim() ||
      !/^\d{2}\/\d{2}$/.test(String(card.expiry || '')) ||
      !/^\d{3}$/.test(String(card.cvc || ''))
    ) {
      return fail(res, 'Enter a valid card number, name, expiry (MM/YY) and CVC');
    }
  }

  const transactionId = `TXN-${booking.payment_method.toUpperCase()}-${Date.now()}`;
  const share = booking.provider_earnings || 0;

  try {
    transaction(() => {
      run(
        "UPDATE payments SET status = 'paid', transaction_id = ?, paid_at = ? WHERE id = ?",
        [transactionId, now(), payment.id]
      );
      const nextStatus = booking.status === 'pending' ? 'confirmed' : booking.status;
      run('UPDATE bookings SET payment_status = \'paid\', status = ? WHERE id = ?', [nextStatus, booking.id]);
      if (booking.provider_id) {
        ensureWallet(booking.provider_id);
        run(
          'UPDATE wallets SET pending = pending + ?, updated_at = ? WHERE provider_id = ?',
          [share, now(), booking.provider_id]
        );
      }
      notify(
        req.user.id,
        'Payment successful',
        `Your ${booking.payment_method.toUpperCase()} payment of ${payment.amount} INR is confirmed.`,
        'payment'
      );
      if (booking.provider_id) {
        notify(
          get('SELECT user_id FROM providers WHERE id = ?', [booking.provider_id]).user_id,
          'Payment received',
          `A payment of ${payment.amount} INR was received for booking #${booking.id}.`,
          'payment'
        );
      }
    });
  } catch (error) {
    return fail(res, 'Could not process payment. Please try again.');
  }

  res.json({ booking: serializeBooking(loadBooking(booking.id), req.user.id, 'customer') });
});

router.post('/:id/cancel', auth, requireRole('customer'), (req, res) => {
  const booking = get('SELECT * FROM bookings WHERE id = ? AND user_id = ?', [
    Number(req.params.id),
    req.user.id
  ]);
  if (!booking) return fail(res, 'Booking not found', 404);
  if (!['pending', 'confirmed', 'accepted'].includes(booking.status)) {
    return fail(res, 'This booking can no longer be cancelled by you');
  }
  const payment = get('SELECT * FROM payments WHERE booking_id = ?', [booking.id]);
  const share = booking.provider_earnings || 0;

  try {
    transaction(() => {
      if (payment && payment.status === 'paid') {
        run("UPDATE payments SET status = 'refunded' WHERE id = ?", [payment.id]);
        run("UPDATE bookings SET payment_status = 'refunded' WHERE id = ?", [booking.id]);
        if (booking.provider_id) {
          ensureWallet(booking.provider_id);
          run(
            'UPDATE wallets SET pending = MAX(pending - ?, 0), updated_at = ? WHERE provider_id = ?',
            [share, now(), booking.provider_id]
          );
        }
      } else if (payment) {
        run("UPDATE payments SET status = 'failed' WHERE id = ?", [payment.id]);
        run("UPDATE bookings SET payment_status = 'failed' WHERE id = ?", [booking.id]);
      }
      run("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [booking.id]);
      notify(req.user.id, 'Booking cancelled', 'Your booking has been cancelled.', 'booking');
      if (booking.provider_id) {
        notify(
          get('SELECT user_id FROM providers WHERE id = ?', [booking.provider_id]).user_id,
          'Booking cancelled',
          `Booking #${booking.id} was cancelled by the customer.`,
          'booking'
        );
      }
    });
  } catch (error) {
    return fail(res, 'Could not cancel the booking');
  }

  res.json({ booking: serializeBooking(loadBooking(booking.id), req.user.id, 'customer') });
});

module.exports = router;