const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const qrcode = require('qrcode');
const { all, get, run, db } = require('./db');

const COMMISSION_PCT = 30;
const JWT_SECRET = process.env.JWT_SECRET || 'fixora-demo-secret-change-me';
const JWT_EXPIRES = process.env.JWT_EXPIRE || '7d';

const now = () => new Date().toISOString();

function todayISO(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    address: row.address,
    city: row.city,
    pincode: row.pincode,
    is_blocked: Boolean(row.is_blocked),
    created_at: row.created_at
  };
}

function publicProvider(row) {
  if (!row) return null;
  return {
    id: row.id,
    user_id: row.user_id,
    business_name: row.business_name,
    category: row.category_name
      ? { id: row.category_id, name: row.category_name, slug: row.category_slug, icon: row.category_icon }
      : null,
    experience: row.experience,
    city: row.city,
    pincode: row.pincode,
    bio: row.bio,
    service_area: row.service_area,
    is_approved: Boolean(row.is_approved),
    verification_status: row.verification_status,
    kyc: {
      bank: {
        account: row.bank_account,
        bank_name: row.bank_name,
        ifsc: row.bank_ifsc,
        verified: Boolean(row.bank_verified)
      },
      pan: { number: row.pan_number, name: row.pan_name, verified: Boolean(row.pan_verified) },
      upi: { id: row.upi_id, verified: Boolean(row.upi_verified) }
    },
    rating: row.rating != null ? Number(row.rating) : undefined,
    review_count: row.review_count != null ? Number(row.review_count) : undefined
  };
}

function loadUserById(userId) {
  return get(
    `SELECT u.*, p.id AS provider_id, p.business_name, p.is_approved, p.verification_status,
            p.category_id, c.name AS category_name
     FROM users u
     LEFT JOIN providers p ON p.user_id = u.id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE u.id = ?`,
    [userId]
  );
}

function loadProviderByUser(userId) {
  return get(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon,
            (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = p.id AND b.status != 'cancelled') AS total_jobs,
            (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = p.id AND b.status = 'completed') AS completed_jobs,
            (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = p.id AND b.status IN ('pending','confirmed','accepted','in_progress')) AS active_jobs,
            (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = p.id AND b.status = 'cancelled') AS cancelled_jobs,
            (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.provider_id = p.id) AS rating,
            (SELECT COUNT(*) FROM reviews r WHERE r.provider_id = p.id) AS review_count
     FROM providers p
     JOIN categories c ON c.id = p.category_id
     WHERE p.user_id = ?`,
    [userId]
  );
}

function loadProviderById(providerId) {
  return get(
    `SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon,
            (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = p.id AND b.status != 'cancelled') AS total_jobs,
            (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = p.id AND b.status = 'completed') AS completed_jobs,
            (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = p.id AND b.status IN ('pending','confirmed','accepted','in_progress')) AS active_jobs,
            (SELECT COUNT(*) FROM bookings b WHERE b.provider_id = p.id AND b.status = 'cancelled') AS cancelled_jobs,
            (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.provider_id = p.id) AS rating,
            (SELECT COUNT(*) FROM reviews r WHERE r.provider_id = p.id) AS review_count
     FROM providers p
     JOIN categories c ON c.id = p.category_id
     WHERE p.id = ?`,
    [providerId]
  );
}

const BOOKING_SQL = `
SELECT b.*,
       u.name AS customer_name, u.phone AS customer_phone, u.email AS customer_email,
       s.title AS service_title, s.price AS service_price, s.duration_min,
       s.icon AS service_icon, s.description AS service_description,
       c.id AS category_id, c.name AS category_name, c.slug AS category_slug,
       p.id AS provider_id, p.business_name, p.city AS provider_city, p.experience,
       up.name AS provider_name, up.phone AS provider_phone,
       (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.provider_id = p.id) AS provider_rating,
       (SELECT COUNT(*) FROM reviews r WHERE r.provider_id = p.id) AS provider_review_count,
       pay.id AS payment_id, pay.amount AS payment_amount, pay.method AS payment_method,
       pay.status AS payment_status, pay.qr_data, pay.transaction_id, pay.paid_at,
       r.id AS review_id, r.rating AS review_rating, r.title AS review_title,
       r.comment AS review_comment, r.created_at AS review_created_at
FROM bookings b
JOIN users u ON u.id = b.user_id
JOIN services s ON s.id = b.service_id
JOIN categories c ON c.id = s.category_id
LEFT JOIN providers p ON p.id = b.provider_id
LEFT JOIN users up ON up.id = p.user_id
LEFT JOIN payments pay ON pay.booking_id = b.id
LEFT JOIN reviews r ON r.booking_id = b.id
WHERE b.id = ?
`;

function serializeBooking(row, viewerId, viewerRole) {
  if (!row) return null;
  const hideCustomer = viewerRole === 'provider' && viewerId !== row.user_id;
  return {
    id: row.id,
    status: row.status,
    address: row.address,
    city: row.city,
    pincode: row.pincode,
    date: row.booking_date,
    time_slot: row.time_slot,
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
      icon: row.service_icon,
      description: row.service_description,
      category: { id: row.category_id, name: row.category_name, slug: row.category_slug }
    },
    provider: row.provider_id
      ? {
          id: row.provider_id,
          business_name: row.business_name,
          name: row.provider_name,
          city: row.provider_city,
          experience: row.experience,
          rating: row.provider_rating != null ? Number(row.provider_rating) : 0,
          review_count: row.provider_review_count || 0
        }
      : null,
    customer:
      hideCustomer
        ? null
        : { id: row.user_id, name: row.customer_name, phone: row.customer_phone, email: row.customer_email },
    payment: row.payment_id
      ? {
          id: row.payment_id,
          amount: row.payment_amount,
          method: row.payment_method,
          status: row.payment_status,
          qr_data: row.qr_data,
          transaction_id: row.transaction_id,
          paid_at: row.paid_at
        }
      : null,
    review: row.review_id
      ? {
          rating: row.review_rating,
          title: row.review_title,
          comment: row.review_comment,
          created_at: row.review_created_at
        }
      : null,
    canPay:
      viewerRole === 'customer' &&
      viewerId === row.user_id &&
      ['pending', 'confirmed', 'accepted'].includes(row.status) &&
      row.payment_status === 'pending' &&
      ['upi', 'card'].includes(row.payment_method),
    canCancel:
      viewerRole === 'customer' &&
      viewerId === row.user_id &&
      ['pending', 'confirmed', 'accepted'].includes(row.status),
    canReview:
      viewerRole === 'customer' &&
      viewerId === row.user_id &&
      row.status === 'completed' &&
      !row.review_id
  };
}

function loadBooking(bookingId) {
  return get(BOOKING_SQL, [bookingId]);
}

function loadServices({ search = '', category = '', limit = 20, offset = 0, includePending = false } = {}) {
  const where = [];
  const params = [];
  if (!includePending) where.push("s.approval_status = 'approved'");
  if (search) {
    where.push('(s.title LIKE ? OR s.description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category) {
    if (/^\d+$/.test(category)) {
      where.push('c.id = ?');
      params.push(Number(category));
    } else {
      where.push('c.slug = ?');
      params.push(category);
    }
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = get(`SELECT COUNT(*) AS total FROM services s JOIN categories c ON c.id = s.category_id ${whereSql}`, params).total;
  const items = all(
    `SELECT s.*, c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon, c.color AS category_color,
            p.business_name, p.city AS provider_city, p.experience,
            up.name AS provider_name,
            (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.provider_id = p.id) AS provider_rating,
            (SELECT COUNT(*) FROM reviews r WHERE r.provider_id = p.id) AS provider_review_count
     FROM services s
     JOIN categories c ON c.id = s.category_id
     LEFT JOIN providers p ON p.id = s.provider_id
     LEFT JOIN users up ON up.id = p.user_id
     ${whereSql}
     ORDER BY s.featured DESC, s.rating DESC, s.id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );
  return { items, total };
}

function loadServiceDetail(serviceId) {
  return get(
    `SELECT s.*, c.name AS category_name, c.slug AS category_slug, c.icon AS category_icon, c.color AS category_color,
            p.business_name, p.city AS provider_city, p.experience,
            up.name AS provider_name, up.phone AS provider_phone,
            (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.provider_id = p.id) AS provider_rating,
            (SELECT COUNT(*) FROM reviews r WHERE r.provider_id = p.id) AS provider_review_count
     FROM services s
     JOIN categories c ON c.id = s.category_id
     LEFT JOIN providers p ON p.id = s.provider_id
     LEFT JOIN users up ON up.id = p.user_id
     WHERE s.id = ?`,
    [serviceId]
  );
}

function serializeService(row, includeOwner = false) {
  if (!row) return null;
  const service = {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    price: row.price,
    duration_min: row.duration_min,
    icon: row.icon,
    approval_status: row.approval_status,
    featured: Boolean(row.featured),
    rating: row.rating != null ? Number(row.rating) : 0,
    review_count: row.review_count || 0,
    category: {
      id: row.category_id,
      name: row.category_name,
      slug: row.category_slug,
      icon: row.category_icon,
      color: row.category_color
    },
    provider: row.provider_id
      ? {
          id: row.provider_id,
          business_name: row.business_name,
          name: row.provider_name,
          city: row.provider_city,
          experience: row.experience,
          rating: row.provider_rating != null ? Number(row.provider_rating) : 0,
          review_count: row.provider_review_count || 0,
          phone: includeOwner ? row.provider_phone : undefined
        }
      : null
  };
  if (includeOwner) {
    service.rejection_reason = row.rejection_reason || null;
    service.provider_id = row.provider_id;
  }
  return service;
}

function providerShare(amount) {
  return Math.round(amount * (100 - COMMISSION_PCT) / 100);
}

function commissionFor(amount) {
  return Math.round((amount * COMMISSION_PCT) / 100);
}

async function makeUpiQr(amount, upiId, note) {
  const beneficiary = upiId || 'demo@fixora';
  const uri = `upi://pay?pa=${encodeURIComponent(beneficiary)}&am=${amount}&cu=INR&tn=${encodeURIComponent(
    note || 'Fixora booking'
  )}&tr=fixora${Date.now()}`;
  return qrcode.toDataURL(uri);
}

function notify(userId, title, message, type = 'general') {
  if (!userId) return;
  run(
    'INSERT INTO notifications (user_id, title, message, type, created_at) VALUES (?, ?, ?, ?, ?)',
    [userId, title, message, type, now()]
  );
}

function ensureWallet(providerId) {
  run(
    "INSERT OR IGNORE INTO wallets (provider_id, available, pending, total_earnings, updated_at) VALUES (?, 0, 0, 0, ?)",
    [providerId, now()]
  );
  return get('SELECT * FROM wallets WHERE provider_id = ?', [providerId]);
}

function getProviderStats(providerId) {
  const jobs = get(
    `SELECT COUNT(*) AS total_jobs,
            COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_jobs,
            COALESCE(SUM(CASE WHEN status IN ('pending','confirmed','accepted','in_progress') THEN 1 ELSE 0 END), 0) AS active_jobs,
            COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_jobs
     FROM bookings WHERE provider_id = ?`,
    [providerId]
  );
  const rating = get('SELECT ROUND(AVG(rating), 1) AS rating, COUNT(*) AS review_count FROM reviews WHERE provider_id = ?', [
    providerId
  ]);
  return {
    total_jobs: jobs.total_jobs,
    completed_jobs: jobs.completed_jobs,
    active_jobs: jobs.active_jobs,
    cancelled_jobs: jobs.cancelled_jobs,
    rating: rating.rating != null ? Number(rating.rating) : 0,
    review_count: rating.review_count || 0
  };
}

function transaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

module.exports = {
  COMMISSION_PCT,
  JWT_SECRET,
  JWT_EXPIRES,
  now,
  todayISO,
  signToken,
  publicUser,
  publicProvider,
  loadUserById,
  loadProviderByUser,
  loadProviderById,
  loadBooking,
  loadServices,
  loadServiceDetail,
  serializeBooking,
  serializeService,
  providerShare,
  commissionFor,
  makeUpiQr,
  notify,
  ensureWallet,
  getProviderStats,
  transaction
};