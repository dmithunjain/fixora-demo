const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { all, get, run } = require('../db');
const {
  JWT_SECRET,
  COMMISSION_PCT,
  providerShare,
  ensureWallet,
  loadBooking,
  loadProviderById,
  publicProvider,
  serializeBooking,
  serializeService,
  notify,
  now,
  transaction
} = require('../utils');
const { adminAuth } = require('../middleware/auth');

const router = express.Router();
const fail = (res, message, status = 400) => res.status(status).json({ message });

function monthRange(offset = 0) {
  const nowDate = new Date();
  const start = new Date(nowDate.getFullYear(), nowDate.getMonth() - offset, 1);
  const end = new Date(nowDate.getFullYear(), nowDate.getMonth() - offset + 1, 1);
  return { start: start.toISOString(), end: end.toISOString() };
}

router.post('/login', (req, res) => {
  const email = (req.body?.email || '').trim().toLowerCase();
  const password = req.body?.password || '';
  const admin = get('SELECT * FROM admins WHERE email = ?', [email]);
  if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
    return fail(res, 'Invalid admin credentials', 401);
  }
  const token = jwt.sign({ sub: admin.id, role: 'admin' }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: admin.id, name: admin.name, email: admin.email, role: 'admin' } });
});

router.get('/stats', adminAuth, (req, res) => {
  const customers = get("SELECT COUNT(*) AS count FROM users WHERE role = 'customer'").count;
  const providersTotal = get('SELECT COUNT(*) AS count FROM providers').count;
  const providersApproved = get('SELECT COUNT(*) AS count FROM providers WHERE is_approved = 1').count;
  const blockedUsers = get('SELECT COUNT(*) AS count FROM users WHERE is_blocked = 1').count;
  const statusRows = all('SELECT status, COUNT(*) AS count FROM bookings GROUP BY status');
  const bookingsByStatus = {
    pending: 0,
    confirmed: 0,
    accepted: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0
  };
  statusRows.forEach((row) => {
    if (row.status in bookingsByStatus) bookingsByStatus[row.status] = row.count;
  });

  const revenue = get("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'paid'").total;
  const companyEarnings = get('SELECT COALESCE(SUM(amount), 0) AS total FROM company_earnings').total;
  const pendingProviders = get('SELECT COUNT(*) AS count FROM providers WHERE is_approved = 0').count;
  const pendingServices = get("SELECT COUNT(*) AS count FROM services WHERE approval_status = 'pending'").count;
  const pendingWithdrawals = get("SELECT COUNT(*) AS count FROM withdrawals WHERE status = 'pending'").count;

  const current = monthRange(0);
  const previous = monthRange(1);
  const currentMonth = get(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'paid' AND paid_at >= ? AND paid_at < ?",
    [current.start, current.end]
  ).total;
  const previousMonth = get(
    "SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'paid' AND paid_at >= ? AND paid_at < ?",
    [previous.start, previous.end]
  ).total;
  const growth = previousMonth > 0 ? Math.round(((currentMonth - previousMonth) / previousMonth) * 100) : currentMonth > 0 ? 100 : 0;

  const revenueSeries = all(
    `SELECT date(paid_at) AS day, SUM(amount) AS total
     FROM payments
     WHERE status = 'paid' AND paid_at >= ?
     GROUP BY day
     ORDER BY day`,
    [new Date(Date.now() - 7 * 86400000).toISOString()]
  );

  const recentBookings = all(
    `SELECT b.id, b.status, b.booking_date, b.time_slot, u.name AS customer_name,
            s.title AS service_title, p.business_name AS provider_name,
            pay.amount AS payment_amount, pay.status AS payment_status
     FROM bookings b
     JOIN users u ON u.id = b.user_id
     JOIN services s ON s.id = b.service_id
     LEFT JOIN providers p ON p.id = b.provider_id
     LEFT JOIN payments pay ON pay.booking_id = b.id
     ORDER BY b.id DESC
     LIMIT 6`
  );

  res.json({
    overview: {
      customers,
      providersTotal,
      providersApproved,
      providersPending: pendingProviders,
      blockedUsers,
      bookings: Object.values(bookingsByStatus).reduce((sum, value) => sum + value, 0),
      revenue,
      companyEarnings,
      pendingProviders,
      pendingServices,
      pendingWithdrawals
    },
    bookingsByStatus,
    revenueSeries,
    recentBookings,
    monthly: { currentMonth, previousMonth, growth }
  });
});

router.get('/users', adminAuth, (req, res) => {
  const search = (req.query.search || '').trim();
  const role = (req.query.role || '').trim();
  const blocked = (req.query.blocked || '').trim();
  const where = [];
  const params = [];

  if (search) {
    where.push('(u.name LIKE ? OR u.email LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (role === 'customer' || role === 'provider') {
    where.push('u.role = ?');
    params.push(role);
  }
  if (blocked === '1') {
    where.push('u.is_blocked = 1');
  } else if (blocked === '0') {
    where.push('u.is_blocked = 0');
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = all(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.is_blocked, u.created_at,
            p.id AS provider_id, p.business_name, p.is_approved, p.verification_status,
            c.name AS category_name,
            (SELECT COUNT(*) FROM bookings b WHERE b.user_id = u.id) AS bookings
     FROM users u
     LEFT JOIN providers p ON p.user_id = u.id
     LEFT JOIN categories c ON c.id = p.category_id
     ${whereSql}
     ORDER BY u.id DESC`,
    params
  );

  res.json({
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      is_blocked: Boolean(row.is_blocked),
      created_at: row.created_at,
      bookings: row.bookings,
      provider: row.provider_id
        ? {
            id: row.provider_id,
            business_name: row.business_name,
            is_approved: Boolean(row.is_approved),
            verification_status: row.verification_status,
            category: row.category_name
          }
        : null
    }))
  });
});

router.put('/users/:id/block', adminAuth, (req, res) => {
  const user = get('SELECT * FROM users WHERE id = ?', [Number(req.params.id)]);
  if (!user) return fail(res, 'User not found', 404);
  const blocked = req.body?.blocked !== undefined ? Boolean(req.body.blocked) : !user.is_blocked;
  run('UPDATE users SET is_blocked = ? WHERE id = ?', [blocked ? 1 : 0, user.id]);
  notify(
    user.id,
    blocked ? 'Account blocked' : 'Account unblocked',
    blocked ? 'Your account has been blocked by an admin.' : 'Your account has been reactivated.',
    'account'
  );
  res.json({ message: blocked ? 'User blocked' : 'User unblocked', is_blocked: blocked });
});

const PROVIDER_LIST_SQL = `
SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon,
       u.name AS user_name, u.email AS user_email, u.phone AS user_phone, u.is_blocked,
       (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = p.id AND b.status != 'cancelled') AS total_jobs,
       (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = p.id AND b.status = 'completed') AS completed_jobs,
       (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.provider_id = p.id) AS rating,
       (SELECT COUNT(*) FROM reviews r WHERE r.provider_id = p.id) AS review_count
FROM providers p
JOIN users u ON u.id = p.user_id
JOIN categories c ON c.id = p.category_id
`;

router.get('/providers', adminAuth, (req, res) => {
  const status = (req.query.status || 'all').trim();
  const where = [];
  if (status === 'pending') where.push('p.is_approved = 0');
  else if (status === 'approved') where.push('p.is_approved = 1');
  else if (status === 'blocked') where.push('u.is_blocked = 1');

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = all(`${PROVIDER_LIST_SQL} ${whereSql} ORDER BY p.id DESC`, []);

  res.json({
    items: rows.map((row) => {
      const provider = publicProvider(row);
      return {
        ...provider,
        user: {
          id: row.user_id,
          name: row.user_name,
          email: row.user_email,
          phone: row.user_phone,
          is_blocked: Boolean(row.is_blocked)
        },
        stats: {
          total_jobs: row.total_jobs,
          completed_jobs: row.completed_jobs,
          rating: row.rating != null ? Number(row.rating) : 0,
          review_count: row.review_count || 0
        }
      };
    })
  });
});

router.put('/providers/:id/approve', adminAuth, (req, res) => {
  const provider = get('SELECT * FROM providers WHERE id = ?', [Number(req.params.id)]);
  if (!provider) return fail(res, 'Provider not found', 404);
  const action = req.body?.action === 'reject' ? 'reject' : 'approve';
  run('UPDATE providers SET is_approved = ?, verification_status = ? WHERE id = ?', [
    action === 'approve' ? 1 : 0,
    action === 'approve' ? 'verified' : 'rejected',
    provider.id
  ]);
  notify(
    provider.user_id,
    action === 'approve' ? 'Provider approved' : 'Provider request rejected',
    action === 'approve'
      ? 'Your provider profile is approved. You can now accept jobs and request withdrawals.'
      : 'Your provider profile was not approved. Contact support for details.',
    'provider'
  );
  res.json({ message: action === 'approve' ? 'Provider approved' : 'Provider request rejected' });
});

router.put('/providers/:id/kyc/:type', adminAuth, (req, res) => {
  const type = req.params.type;
  if (!['bank', 'pan', 'upi'].includes(type)) return fail(res, 'Invalid KYC document type');
  const provider = get('SELECT * FROM providers WHERE id = ?', [Number(req.params.id)]);
  if (!provider) return fail(res, 'Provider not found', 404);

  const column = { bank: 'bank_verified', pan: 'pan_verified', upi: 'upi_verified' }[type];
  const verify = req.body?.action !== 'reject';
  run(`UPDATE providers SET ${column} = ? WHERE id = ?`, [verify ? 1 : 0, provider.id]);

  const flags = get('SELECT bank_verified, pan_verified, upi_verified FROM providers WHERE id = ?', [provider.id]);
  if (flags.bank_verified && flags.pan_verified && flags.upi_verified) {
    run('UPDATE providers SET verification_status = ? WHERE id = ?', ['verified', provider.id]);
  } else {
    run('UPDATE providers SET verification_status = ? WHERE id = ?', ['pending', provider.id]);
  }

  notify(
    provider.user_id,
    'KYC document updated',
    `Your ${type.toUpperCase()} details were ${verify ? 'verified' : 'rejected'} by admin.`,
    'kyc'
  );
  res.json({ message: 'KYC updated' });
});

router.put('/providers/:id/block', adminAuth, (req, res) => {
  const provider = get('SELECT p.*, u.id AS user_id, u.is_blocked FROM providers p JOIN users u ON u.id = p.user_id WHERE p.id = ?', [
    Number(req.params.id)
  ]);
  if (!provider) return fail(res, 'Provider not found', 404);
  const blocked = req.body?.blocked !== undefined ? Boolean(req.body.blocked) : !provider.is_blocked;
  run('UPDATE users SET is_blocked = ? WHERE id = ?', [blocked ? 1 : 0, provider.user_id]);
  notify(
    provider.user_id,
    blocked ? 'Provider account blocked' : 'Provider account unblocked',
    blocked ? 'Your provider account has been blocked by an admin.' : 'Your provider account has been reactivated.',
    'account'
  );
  res.json({ message: blocked ? 'Provider blocked' : 'Provider unblocked', is_blocked: blocked });
});

router.get('/services', adminAuth, (req, res) => {
  const status = (req.query.status || 'all').trim();
  const where = [];
  if (['pending', 'approved', 'rejected'].includes(status)) where.push('s.approval_status = ?');

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = all(
    `SELECT s.*, c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon, c.color AS category_color,
            p.business_name, up.name AS provider_name, p.is_approved AS provider_approved,
            (SELECT COUNT(*) FROM bookings b WHERE b.service_id = s.id) AS booking_count
     FROM services s
     JOIN categories c ON c.id = s.category_id
     LEFT JOIN providers p ON p.id = s.provider_id
     LEFT JOIN users up ON up.id = p.user_id
     ${whereSql}
     ORDER BY s.id DESC`,
    where.length ? [status] : []
  );

  res.json({
    items: rows.map((row) => ({
      ...serializeService(row, true),
      provider_approved: Boolean(row.provider_approved),
      booking_count: row.booking_count
    }))
  });
});

router.put('/services/:id/approve', adminAuth, (req, res) => {
  const service = get('SELECT * FROM services WHERE id = ?', [Number(req.params.id)]);
  if (!service) return fail(res, 'Service not found', 404);
  const reject = req.body?.action === 'reject';
  run('UPDATE services SET approval_status = ?, rejection_reason = ? WHERE id = ?', [
    reject ? 'rejected' : 'approved',
    reject ? (req.body?.reason || 'Rejected by admin') : null,
    service.id
  ]);
  if (service.provider_id) {
    notify(
      get('SELECT user_id FROM providers WHERE id = ?', [service.provider_id]).user_id,
      reject ? 'Service request rejected' : 'Service approved',
      reject
        ? `Your service "${service.title}" was rejected. ${req.body?.reason || 'Contact support for details.'}`
        : `Your service "${service.title}" is now visible and bookable.`,
      'service'
    );
  }
  res.json({ message: reject ? 'Service rejected' : 'Service approved' });
});

router.delete('/services/:id', adminAuth, (req, res) => {
  const service = get('SELECT * FROM services WHERE id = ?', [Number(req.params.id)]);
  if (!service) return fail(res, 'Service not found', 404);
  const bookings = get('SELECT COUNT(*) AS count FROM bookings WHERE service_id = ?', [service.id]).count;
  if (bookings > 0) return fail(res, 'Cannot delete a service that has bookings');
  run('DELETE FROM services WHERE id = ?', [service.id]);
  res.json({ message: 'Service deleted' });
});

const BOOKING_ADMIN_SQL = `
SELECT b.*, pay.id AS payment_id, pay.status AS pay_status, pay.method AS pay_method, pay.amount AS pay_amount
FROM bookings b
LEFT JOIN payments pay ON pay.booking_id = b.id
`;

router.get('/bookings', adminAuth, (req, res) => {
  const status = (req.query.status || '').trim();
  const where = status ? 'WHERE b.status = ?' : '';
  const params = status ? [status] : [];
  const rows = all(
    `SELECT b.*, u.name AS customer_name, u.phone AS customer_phone, u.email AS customer_email,
            s.title AS service_title, s.price AS service_price, s.duration_min, s.icon AS service_icon,
            c.name AS category_name, c.slug AS category_slug,
            p.id AS provider_id, p.business_name, up.name AS provider_name, up.phone AS provider_phone,
            pay.id AS payment_id, pay.amount AS payment_amount, pay.method AS payment_method,
            pay.status AS payment_status, pay.qr_data, pay.transaction_id, pay.paid_at,
            r.id AS review_id
     FROM bookings b
     JOIN users u ON u.id = b.user_id
     JOIN services s ON s.id = b.service_id
     JOIN categories c ON c.id = s.category_id
     LEFT JOIN providers p ON p.id = b.provider_id
     LEFT JOIN users up ON up.id = p.user_id
     LEFT JOIN payments pay ON pay.booking_id = b.id
     LEFT JOIN reviews r ON r.booking_id = b.id
     WHERE 1 = 1 ${status ? 'AND b.status = ?' : ''}
     ORDER BY b.id DESC`,
    params
  );

  res.json({ items: rows.map((row) => serializeBooking(row, null, 'admin')) });
});

router.put('/bookings/:id/status', adminAuth, (req, res) => {
  const status = req.body?.status;
  const allowed = ['pending', 'confirmed', 'accepted', 'in_progress', 'completed', 'cancelled'];
  if (!allowed.includes(status)) return fail(res, 'Invalid booking status');

  const row = get(
    `SELECT b.*, pay.id AS payment_id, pay.status AS pay_status, pay.method AS pay_method
     FROM bookings b
     LEFT JOIN payments pay ON pay.booking_id = b.id
     WHERE b.id = ?`,
    [Number(req.params.id)]
  );
  if (!row) return fail(res, 'Booking not found', 404);
  if (row.status === status) return res.json({ message: 'Booking status unchanged', booking: serializeBooking(loadBooking(row.id), null, 'admin') });

  if (status === 'completed') {
    if (row.status === 'cancelled') return fail(res, 'Cannot complete a cancelled booking');
    if (row.pay_status === 'failed' || row.pay_status === 'refunded') {
      return fail(res, 'Cannot complete a booking with a failed or refunded payment');
    }
    if (row.pay_status === 'pending' && row.pay_method !== 'cod') {
      return fail(res, 'Payment must be completed before marking a booking complete');
    }
  }
  if (status === 'cancelled') {
    if (row.status === 'completed') return fail(res, 'Completed bookings cannot be cancelled');
    if (row.status === 'in_progress' && row.pay_status === 'paid') {
      return fail(res, 'Cannot cancel an in-progress paid booking');
    }
  }

  const share = row.provider_earnings || 0;

  try {
    transaction(() => {
      if (status === 'completed') {
        if (row.pay_status === 'pending' && row.pay_method === 'cod') {
          run(
            "UPDATE payments SET status = 'paid', paid_at = ?, transaction_id = ? WHERE id = ?",
            [now(), `TXN-COD-${Date.now()}`, row.payment_id]
          );
          run("UPDATE bookings SET payment_status = 'paid' WHERE id = ?", [row.id]);
        }
        ensureWallet(row.provider_id);
        run(
          `UPDATE wallets
           SET pending = MAX(pending - ?, 0),
               available = available + ?,
               total_earnings = total_earnings + ?,
               updated_at = ?
           WHERE provider_id = ?`,
          [share, share, share, now(), row.provider_id]
        );
        run('UPDATE bookings SET status = \'completed\' WHERE id = ?', [row.id]);
      } else if (status === 'cancelled') {
        if (row.pay_status === 'paid') {
          run("UPDATE payments SET status = 'refunded' WHERE id = ?", [row.payment_id]);
          run("UPDATE bookings SET payment_status = 'refunded' WHERE id = ?", [row.id]);
          if (row.provider_id) {
            ensureWallet(row.provider_id);
            run(
              'UPDATE wallets SET pending = MAX(pending - ?, 0), updated_at = ? WHERE provider_id = ?',
              [share, now(), row.provider_id]
            );
          }
        } else {
          if (row.payment_id) run("UPDATE payments SET status = 'failed' WHERE id = ?", [row.payment_id]);
          run("UPDATE bookings SET payment_status = 'failed' WHERE id = ?", [row.id]);
        }
        run("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [row.id]);
      } else {
        run('UPDATE bookings SET status = ? WHERE id = ?', [status, row.id]);
      }

      notify(row.user_id, 'Booking status updated', `Booking #${row.id} is now ${status.replaceAll('_', ' ')}.`, 'booking');
      if (row.provider_id) {
        notify(
          get('SELECT user_id FROM providers WHERE id = ?', [row.provider_id]).user_id,
          'Booking status updated',
          `Booking #${row.id} is now ${status.replaceAll('_', ' ')}.`,
          'booking'
        );
      }
    });
  } catch (error) {
    return fail(res, 'Could not update booking status');
  }

  res.json({ message: 'Booking status updated', booking: serializeBooking(loadBooking(row.id), null, 'admin') });
});

router.put('/bookings/:id/assign', adminAuth, (req, res) => {
  const providerId = Number(req.body?.providerId);
  const provider = get(
    `SELECT p.*, u.is_blocked FROM providers p
     JOIN users u ON u.id = p.user_id
     WHERE p.id = ? AND p.is_approved = 1 AND u.is_blocked = 0`,
    [providerId]
  );
  if (!provider) return fail(res, 'Choose an approved, unblocked provider');

  const row = get(
    `SELECT b.*, pay.status AS pay_status, s.price AS service_price
     FROM bookings b
     JOIN services s ON s.id = b.service_id
     LEFT JOIN payments pay ON pay.booking_id = b.id
     WHERE b.id = ?`,
    [Number(req.params.id)]
  );
  if (!row) return fail(res, 'Booking not found', 404);
  if (row.provider_id && row.status !== 'pending') {
    return fail(res, 'This booking already has a provider assigned');
  }

  const share = providerShare(row.service_price);

  try {
    transaction(() => {
      run('UPDATE bookings SET provider_id = ?, provider_earnings = ? WHERE id = ?', [
        provider.id,
        share,
        row.id
      ]);
      if (row.pay_status === 'paid') {
        ensureWallet(provider.id);
        run(
          'UPDATE wallets SET pending = pending + ?, updated_at = ? WHERE provider_id = ?',
          [share, now(), provider.id]
        );
      }
      notify(
        provider.user_id,
        'New booking assigned',
        `Booking #${row.id} has been assigned to you.`,
        'booking'
      );
      notify(
        row.user_id,
        'Provider assigned',
        `A provider has been assigned to booking #${row.id}.`,
        'booking'
      );
    });
  } catch (error) {
    return fail(res, 'Could not assign provider');
  }

  res.json({ message: 'Provider assigned', booking: serializeBooking(loadBooking(row.id), null, 'admin') });
});

router.get('/payments', adminAuth, (req, res) => {
  const status = (req.query.status || '').trim();
  const rows = all(
    `SELECT pay.*, b.status AS booking_status, b.payment_method AS booking_method,
            u.name AS customer_name, s.title AS service_title,
            p.business_name AS provider_name
     FROM payments pay
     JOIN bookings b ON b.id = pay.booking_id
     JOIN users u ON u.id = pay.user_id
     JOIN services s ON s.id = b.service_id
     LEFT JOIN providers p ON p.id = pay.provider_id
     ${status ? 'WHERE pay.status = ?' : ''}
     ORDER BY pay.id DESC`,
    status ? [status] : []
  );

  res.json({
    items: rows.map((row) => ({
      id: row.id,
      booking_id: row.booking_id,
      amount: row.amount,
      method: row.method,
      status: row.status,
      transaction_id: row.transaction_id,
      created_at: row.created_at,
      paid_at: row.paid_at,
      booking_status: row.booking_status,
      customer: { name: row.customer_name },
      service: { title: row.service_title },
      provider: { name: row.provider_name }
    }))
  });
});

router.put('/payments/:id/verify', adminAuth, (req, res) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', [Number(req.params.id)]);
  if (!payment) return fail(res, 'Payment not found', 404);
  if (payment.status !== 'pending') return fail(res, 'Only pending payments can be verified');

  const booking = get('SELECT * FROM bookings WHERE id = ?', [payment.booking_id]);
  if (!booking) return fail(res, 'Booking not found', 404);

  try {
    transaction(() => {
      const transactionId = `TXN-ADMIN-${Date.now()}`;
      run(
        "UPDATE payments SET status = 'paid', paid_at = ?, transaction_id = ? WHERE id = ?",
        [now(), transactionId, payment.id]
      );
      run("UPDATE bookings SET payment_status = 'paid' WHERE id = ?", [booking.id]);
      if (booking.status === 'pending') run("UPDATE bookings SET status = 'confirmed' WHERE id = ?", [booking.id]);
      if (payment.provider_id) {
        ensureWallet(payment.provider_id);
        run(
          'UPDATE wallets SET pending = pending + ?, updated_at = ? WHERE provider_id = ?',
          [providerShare(payment.amount), now(), payment.provider_id]
        );
      }
      notify(booking.user_id, 'Payment verified', `Your payment of ${payment.amount} INR was verified.`, 'payment');
      if (payment.provider_id) {
        notify(
          get('SELECT user_id FROM providers WHERE id = ?', [payment.provider_id]).user_id,
          'Payment verified',
          `Payment of ${payment.amount} INR for booking #${booking.id} was verified.`,
          'payment'
        );
      }
    });
  } catch (error) {
    return fail(res, 'Could not verify payment');
  }

  res.json({ message: 'Payment verified' });
});

router.put('/payments/:id/reject', adminAuth, (req, res) => {
  const payment = get('SELECT * FROM payments WHERE id = ?', [Number(req.params.id)]);
  if (!payment) return fail(res, 'Payment not found', 404);
  if (payment.status !== 'pending') return fail(res, 'Only pending payments can be rejected');

  const booking = get('SELECT * FROM bookings WHERE id = ?', [payment.booking_id]);
  if (!booking) return fail(res, 'Booking not found', 404);

  try {
    transaction(() => {
      run("UPDATE payments SET status = 'failed' WHERE id = ?", [payment.id]);
      run("UPDATE bookings SET payment_status = 'failed', status = 'cancelled' WHERE id = ?", [booking.id]);
      notify(booking.user_id, 'Payment rejected', `Payment for booking #${booking.id} was rejected and the booking was cancelled.`, 'payment');
      if (payment.provider_id) {
        notify(
          get('SELECT user_id FROM providers WHERE id = ?', [payment.provider_id]).user_id,
          'Booking cancelled',
          `Booking #${booking.id} was cancelled because payment was rejected.`,
          'booking'
        );
      }
    });
  } catch (error) {
    return fail(res, 'Could not reject payment');
  }

  res.json({ message: 'Payment rejected' });
});

router.get('/withdrawals', adminAuth, (req, res) => {
  const status = (req.query.status || '').trim();
  const rows = all(
    `SELECT w.*, p.business_name, p.user_id AS provider_user_id, u.name AS provider_name, u.email AS provider_email
     FROM withdrawals w
     JOIN providers p ON p.id = w.provider_id
     JOIN users u ON u.id = p.user_id
     ${status ? 'WHERE w.status = ?' : ''}
     ORDER BY w.id DESC`,
    status ? [status] : []
  );

  res.json({
    items: rows.map((row) => ({
      ...row,
      provider: { id: row.provider_id, name: row.provider_name, business_name: row.business_name, email: row.provider_email }
    }))
  });
});

router.put('/withdrawals/:id/approve', adminAuth, (req, res) => {
  const withdrawal = get('SELECT * FROM withdrawals WHERE id = ?', [Number(req.params.id)]);
  if (!withdrawal) return fail(res, 'Withdrawal not found', 404);
  if (withdrawal.status !== 'pending') return fail(res, 'Only pending withdrawals can be approved');

  try {
    transaction(() => {
      run('UPDATE withdrawals SET status = \'approved\', processed_at = ? WHERE id = ?', [now(), withdrawal.id]);
      run(
        'INSERT INTO company_earnings (withdrawal_id, provider_id, amount, commission_pct, type, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [withdrawal.id, withdrawal.provider_id, withdrawal.commission, COMMISSION_PCT, 'withdrawal_commission', now()]
      );
      notify(
        withdrawal.provider_id
          ? get('SELECT user_id FROM providers WHERE id = ?', [withdrawal.provider_id]).user_id
          : null,
        'Withdrawal approved',
        `Your withdrawal of ${withdrawal.amount} INR was approved. Commission: ${withdrawal.commission} INR. Net paid: ${withdrawal.net_amount} INR.`,
        'wallet'
      );
    });
  } catch (error) {
    return fail(res, 'Could not approve withdrawal');
  }

  res.json({ message: 'Withdrawal approved' });
});

router.put('/withdrawals/:id/reject', adminAuth, (req, res) => {
  const withdrawal = get('SELECT * FROM withdrawals WHERE id = ?', [Number(req.params.id)]);
  if (!withdrawal) return fail(res, 'Withdrawal not found', 404);
  if (withdrawal.status !== 'pending') return fail(res, 'Only pending withdrawals can be rejected');

  try {
    transaction(() => {
      run('UPDATE withdrawals SET status = \'rejected\', rejection_reason = ?, processed_at = ? WHERE id = ?', [
        (req.body?.reason || 'Rejected by admin').trim() || 'Rejected by admin',
        now(),
        withdrawal.id
      ]);
      run('UPDATE wallets SET available = available + ?, updated_at = ? WHERE provider_id = ?', [
        withdrawal.amount,
        now(),
        withdrawal.provider_id
      ]);
      notify(
        get('SELECT user_id FROM providers WHERE id = ?', [withdrawal.provider_id]).user_id,
        'Withdrawal rejected',
        `Your withdrawal of ${withdrawal.amount} INR was rejected. The funds have been returned to your wallet.`,
        'wallet'
      );
    });
  } catch (error) {
    return fail(res, 'Could not reject withdrawal');
  }

  res.json({ message: 'Withdrawal rejected' });
});

router.get('/earnings', adminAuth, (req, res) => {
  const rows = all(
    `SELECT ce.*, w.amount AS withdrawal_amount, w.net_amount, w.status AS withdrawal_status,
            p.business_name, u.name AS provider_name, u.email AS provider_email
     FROM company_earnings ce
     JOIN withdrawals w ON w.id = ce.withdrawal_id
     JOIN providers p ON p.id = ce.provider_id
     JOIN users u ON u.id = p.user_id
     ORDER BY ce.id DESC`
  );
  const thisMonth = get(
    `SELECT COALESCE(SUM(amount), 0) AS total FROM company_earnings
     WHERE created_at >= ?`,
    [new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()]
  ).total;

  res.json({
    items: rows.map((row) => ({
      ...row,
      provider: { id: row.provider_id, name: row.provider_name, business_name: row.business_name, email: row.provider_email }
    })),
    summary: {
      total: rows.reduce((sum, row) => sum + row.amount, 0),
      thisMonth,
      count: rows.length
    }
  });
});

module.exports = router;