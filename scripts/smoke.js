const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');

const PORT = 5123;
const BASE = `http://127.0.0.1:${PORT}`;
const DB_PATH = path.join(__dirname, '..', 'server', 'data', 'smoke.db');

for (const file of [DB_PATH, `${DB_PATH}-wal`, `${DB_PATH}-shm`]) {
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

const child = spawn(process.execPath, ['server.js'], {
  cwd: path.join(__dirname, '..', 'server'),
  env: { ...process.env, PORT: String(PORT), DB_PATH, JWT_SECRET: 'smoke-secret' },
  stdio: ['ignore', 'pipe', 'pipe']
});

let logs = '';
child.stdout.on('data', (chunk) => {
  logs += chunk.toString();
});
child.stderr.on('data', (chunk) => {
  logs += chunk.toString();
});

async function waitForServer() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return;
    } catch (error) {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Server did not start. Logs:\n${logs}`);
}

async function api(pathname, options = {}) {
  const response = await fetch(`${BASE}${pathname}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${options.method || 'GET'} ${pathname} -> ${response.status}: ${data.message || 'unknown error'}`);
  }
  return data;
}

async function login(email, password) {
  return api('/api/auth/login', { method: 'POST', body: { email, password } });
}

async function main() {
  await waitForServer();
  let customerToken;
  let providerToken;
  let adminToken;
  let bookingId;
  const tests = [];
  const test = async (name, fn) => {
    try {
      await fn();
      tests.push(name);
      console.log(`  PASS  ${name}`);
    } catch (error) {
      console.error(`  FAIL  ${name}`);
      console.error(`        ${error.message}`);
      throw error;
    }
  };

  console.log('\nFixora smoke test\n');

  await test('demo accounts can log in', async () => {
    const customer = await login('demo@fixora.com', 'demo123');
    const provider = await login('meera@fixora.com', 'provider123');
    const admin = await api('/api/admin/login', { method: 'POST', body: { email: 'admin@fixora.com', password: 'admin123' } });
    assert.equal(customer.user.role, 'customer');
    assert.equal(provider.user.role, 'provider');
    assert.equal(provider.provider.is_approved, true);
    assert.equal(admin.user.role, 'admin');
customerToken = customer.token;
providerToken = provider.token;
    adminToken = admin.token;
  });

  await test('public catalogue loads services and categories', async () => {
    const catalog = await api('/api/services?limit=100');
    assert.ok(catalog.total >= 14);
    assert.ok(catalog.items.length >= 14);
    const categories = await api('/api/categories');
    assert.ok(categories.categories.length >= 8);
  });

  await test('customer creates a UPI booking and gets a QR code', async () => {
    const catalog = await api('/api/services?search=Kitchen Cleaning');
    const service = catalog.items.find((item) => item.slug === 'kitchen-cleaning');
    assert.ok(service);
    const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const created = await api('/api/bookings', {
      method: 'POST',
      token: customerToken,
      body: {
        serviceId: service.id,
        date,
        timeSlot: '10:00 AM - 11:00 AM',
        address: '9 Test Street, Delhi',
        city: 'Delhi',
        pincode: '110001',
        notes: 'Smoke test booking',
        paymentMethod: 'upi'
      }
    });
    assert.equal(created.booking.status, 'pending');
    assert.equal(created.booking.payment.status, 'pending');
    assert.equal(created.booking.payment_method, 'upi');
    assert.ok(created.booking.payment.qr_data.startsWith('data:image/png'));
    bookingId = created.booking.id;
  });

  await test('customer pays and the provider job is released on completion', async () => {
    const paid = await api(`/api/bookings/${bookingId}/pay`, {
      method: 'POST',
      token: customerToken,
      body: {}
    });
    assert.equal(paid.booking.payment_status, 'paid');
    assert.equal(paid.booking.status, 'confirmed');

    const jobs = await api('/api/providers/me/jobs', { token: providerToken });
const job = jobs.items.find((item) => item.id === bookingId);
    assert.ok(job, 'provider should see the new job');
    assert.equal(job.actions.accept, true);

    const accepted = await api(`/api/providers/me/jobs/${bookingId}/status`, {
      method: 'PUT',
      token: providerToken,
      body: { action: 'accept' }
    });
    assert.equal(accepted.booking.status, 'accepted');

    const started = await api(`/api/providers/me/jobs/${bookingId}/status`, {
      method: 'PUT',
      token: providerToken,
      body: { action: 'start' }
    });
    assert.equal(started.booking.status, 'in_progress');

    const walletBefore = await api('/api/wallet/me', { token: providerToken });
    const completed = await api(`/api/providers/me/jobs/${bookingId}/status`, {
      method: 'PUT',
      token: providerToken,
      body: { action: 'complete', workNote: 'Smoke test work completed' }
    });
    assert.equal(completed.booking.status, 'completed');
    assert.equal(completed.booking.work_proof, 'Smoke test work completed');

    const walletAfter = await api('/api/wallet/me', { token: providerToken });
    const share = 840;
    assert.equal(walletAfter.wallet.available, walletBefore.wallet.available + share);
    assert.equal(walletAfter.wallet.pending, walletBefore.wallet.pending - share);
    assert.equal(walletAfter.wallet.total_earnings, walletBefore.wallet.total_earnings + share);
  });

  await test('customer can review a completed booking once', async () => {
    await api('/api/reviews', {
      method: 'POST',
      token: customerToken,
      body: { bookingId: bookingId, rating: 5, title: 'Smoke review', comment: 'Worked perfectly.' }
    });
    await assert.rejects(
      () =>
        api('/api/reviews', {
          method: 'POST',
          token: customerToken,
          body: { bookingId: bookingId, rating: 3, title: 'Duplicate', comment: 'No' }
        }),
      /already reviewed/
    );
  });

  await test('provider can request a withdrawal and admin can approve it', async () => {
    const wallet = await api('/api/wallet/me', { token: providerToken });
    const amount = Math.min(500, wallet.wallet.available);
    const withdrawal = await api('/api/wallet/me/withdraw', {
      method: 'POST',
      token: providerToken,
      body: { amount }
    });
    assert.equal(withdrawal.withdrawal.status, 'pending');
    assert.equal(withdrawal.withdrawal.commission, Math.round(amount * 0.3));
    assert.equal(withdrawal.wallet.available, wallet.wallet.available - amount);

    const withdrawals = await api('/api/admin/withdrawals', { token: adminToken });
    const adminWithdrawal = withdrawals.items.find((item) => item.id === withdrawal.withdrawal.id);
    assert.ok(adminWithdrawal);
    await api(`/api/admin/withdrawals/${withdrawal.withdrawal.id}/approve`, {
      method: 'PUT',
      token: adminToken,
      body: {}
    });

    const earnings = await api('/api/admin/earnings', { token: adminToken });
    assert.ok(
      earnings.items.some((item) => item.withdrawal_id === withdrawal.withdrawal.id),
      'company earning should be recorded'
    );
    assert.equal(earnings.summary.total > 0, true);
  });

  await test('admin can approve a pending provider service and KYC update works', async () => {
    const pendingServices = await api('/api/admin/services?status=pending', { token: adminToken });
    const pest = pendingServices.items.find((item) => item.slug === 'pest-control');
    assert.ok(pest, 'seed should include a pending service');
    await api(`/api/admin/services/${pest.id}/approve`, {
      method: 'PUT',
      token: adminToken,
      body: { action: 'approve' }
    });
    const catalog = await api('/api/services?search=Pest Control');
    assert.ok(catalog.items.some((item) => item.slug === 'pest-control'));

    const kyc = await api('/api/providers/me/kyc', {
      method: 'PUT',
      token: providerToken,
      body: {
        bank_account: '9876543210',
        bank_name: 'HDFC Bank',
        bank_ifsc: 'HDFC0000000',
        pan_number: 'PQRST5678D',
        pan_name: 'Meera Nair',
        upi_id: 'meera@upi'
      }
    });
    assert.ok(kyc.message);
  });

  await test('admin sees stats, users, providers, bookings, payments and earnings', async () => {
    const stats = await api('/api/admin/stats', { token: adminToken });
    assert.ok(stats.overview.bookings >= 5);
    assert.ok(stats.overview.revenue > 0);
    assert.ok(stats.recentBookings.length > 0);

    const users = await api('/api/admin/users', { token: adminToken });
    assert.ok(users.items.length >= 8);

    const providers = await api('/api/admin/providers', { token: adminToken });
    assert.ok(providers.items.length >= 7);

    const bookings = await api('/api/admin/bookings', { token: adminToken });
    assert.ok(bookings.items.some((item) => item.id === bookingId));

    const payments = await api('/api/admin/payments', { token: adminToken });
    assert.ok(payments.items.length > 0);

    const earnings = await api('/api/admin/earnings', { token: adminToken });
    assert.ok(earnings.summary.count > 0);
  });

  await test('customer and provider registration work, and admin approval activates providers', async () => {
    const categories = await api('/api/categories');
    const category = categories.categories.find((item) => item.slug === 'cleaning');
    const newCustomer = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Customer',
        email: 'test.customer@fixora.com',
        phone: '9999999999',
        password: 'customer123',
        role: 'customer',
        address: '1 Test Street',
        city: 'Delhi',
        pincode: '110001'
      }
    });
    assert.equal(newCustomer.user.role, 'customer');

    const newProvider = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Provider',
        email: 'test.provider@fixora.com',
        phone: '9888888888',
        password: 'provider123',
        role: 'provider',
        business_name: 'Test Cleaning Co',
        category_id: category.id,
        experience: 2,
        city: 'Delhi',
        pincode: '110001',
        bio: 'Smoke test provider'
      }
    });
    assert.equal(newProvider.provider.is_approved, false);

    const adminProviders = await api('/api/admin/providers', { token: adminToken });
    const pendingProvider = adminProviders.items.find((item) => item.user.email === 'test.provider@fixora.com');
    assert.ok(pendingProvider);
    await api(`/api/admin/providers/${pendingProvider.id}/approve`, {
      method: 'PUT',
      token: adminToken,
      body: { action: 'approve' }
    });
    const approved = await api('/api/providers/me', { token: newProvider.token });
    assert.equal(approved.provider.is_approved, true);
  });

  console.log(`\nAll ${tests.length} smoke checks passed.\n`);
}

main()
  .catch((error) => {
    console.error('\nSmoke test failed:', error.message);
    console.error('\nServer logs:\n', logs);
    process.exitCode = 1;
  })
.finally(async () => {
  child.kill('SIGKILL');
  await new Promise((resolve) => setTimeout(resolve, 300));
  for (const file of [DB_PATH, `${DB_PATH}-wal`, `${DB_PATH}-shm`]) {
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
});

