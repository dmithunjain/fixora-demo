const express = require('express');
const { all, get, run } = require('../db');
const {
  commissionFor,
  ensureWallet,
  notify,
  now,
  transaction
} = require('../utils');
const { auth, requireProvider } = require('../middleware/auth');

const router = express.Router();
const fail = (res, message, status = 400) => res.status(status).json({ message });

router.get('/me', auth, requireProvider, (req, res) => {
  const wallet = ensureWallet(req.provider.id);
  const earnings = get(
    `SELECT COALESCE(SUM(provider_earnings), 0) AS total_earned, COUNT(*) AS completed
     FROM bookings WHERE provider_id = ? AND status = 'completed'`,
    [req.provider.id]
  );
  const withdrawals = all(
    'SELECT * FROM withdrawals WHERE provider_id = ? ORDER BY id DESC',
    [req.provider.id]
  );
  const summary = {
    total_earned: earnings.total_earned,
    completed_jobs: earnings.completed,
    pending_requests: withdrawals.filter((w) => w.status === 'pending').length,
    approved_total: withdrawals
      .filter((w) => w.status === 'approved')
      .reduce((sum, w) => sum + w.net_amount, 0),
    rejected_total: withdrawals
      .filter((w) => w.status === 'rejected')
      .reduce((sum, w) => sum + w.amount, 0)
  };

  res.json({
    wallet: {
      available: wallet.available,
      pending: wallet.pending,
      total_earnings: wallet.total_earnings
    },
    earnings: {
      total_earned: earnings.total_earned,
      completed: earnings.completed
    },
    withdrawals,
    summary
  });
});

router.post('/me/withdraw', auth, requireProvider, (req, res) => {
  const amount = Number(req.body?.amount);
  if (!Number.isInteger(amount) || amount < 100) {
    return fail(res, 'Withdrawal amount must be a whole number of at least 100');
  }
  if (!req.provider.is_approved) return fail(res, 'Your provider profile is awaiting approval', 403);
  if (!req.provider.bank_account || !req.provider.bank_ifsc || !req.provider.upi_id) {
    return fail(res, 'Add bank and UPI details before requesting a withdrawal');
  }

  const wallet = ensureWallet(req.provider.id);
  if (amount > wallet.available) return fail(res, 'Insufficient available balance');

  const commission = commissionFor(amount);
  const netAmount = amount - commission;
  let withdrawal;

  try {
    transaction(() => {
      const result = run(
        'UPDATE wallets SET available = available - ?, updated_at = ? WHERE provider_id = ? AND available >= ?',
        [amount, now(), req.provider.id, amount]
      );
      if (result.changes === 0) throw new Error('INSUFFICIENT_BALANCE');

      const info = run(
        `INSERT INTO withdrawals
         (provider_id, amount, commission, net_amount, status, bank_account, bank_name, bank_ifsc, upi_id, created_at)
         VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`,
        [
          req.provider.id,
          amount,
          commission,
          netAmount,
          req.provider.bank_account,
          req.provider.bank_name,
          req.provider.bank_ifsc,
          req.provider.upi_id,
          now()
        ]
      );
      withdrawal = get('SELECT * FROM withdrawals WHERE id = ?', [Number(info.lastInsertRowid)]);
      notify(
        req.provider.user_id,
        'Withdrawal requested',
        `You requested ${amount} INR. A 30% commission of ${commission} INR will apply on approval.`,
        'wallet'
      );
    });
  } catch (error) {
    if (error.message === 'INSUFFICIENT_BALANCE') return fail(res, 'Insufficient available balance');
    return fail(res, 'Could not process withdrawal');
  }

  res.status(201).json({ withdrawal, wallet: ensureWallet(req.provider.id) });
});

module.exports = router;