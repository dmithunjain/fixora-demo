const bcrypt = require('bcryptjs');
const { all, get, run } = require('./db');
const { now, todayISO, makeUpiQr, notify } = require('./utils');

const hash = (value) => bcrypt.hashSync(value, 10);

async function seedDatabase() {
  run('DELETE FROM notifications');
  run('DELETE FROM reviews');
  run('DELETE FROM company_earnings');
  run('DELETE FROM withdrawals');
  run('DELETE FROM payments');
  run('DELETE FROM bookings');
  run('DELETE FROM wallets');
  run('DELETE FROM services');
  run('DELETE FROM providers');
  run('DELETE FROM users');
  run('DELETE FROM admins');
  run('DELETE FROM categories');

  const categoryIds = {};
  const categories = [
    ['Salon & Spa', 'salon-spa', 'Hair styling, facials, spa treatments', 'sparkles', '#f43f5e', 1],
    ['Electrical', 'electrical', 'Wiring, repairs, installations', 'zap', '#f59e0b', 2],
    ['Plumbing', 'plumbing', 'Pipe fitting, leak repairs, drainage', 'droplets', '#0ea5e9', 3],
    ['Cleaning', 'cleaning', 'Home cleaning, deep cleaning', 'sparkles', '#10b981', 4],
    ['Appliance Repair', 'appliance-repair', 'AC, fridge, washing machine repair', 'wrench', '#8b5cf6', 5],
    ['Pest Control', 'pest-control', 'Pest extermination services', 'bug', '#ef4444', 6],
    ['Beauty & Grooming', 'beauty-grooming', 'Makeup, threading, grooming', 'flower2', '#ec4899', 7],
    ['Furniture', 'furniture', 'Assembly, repair, painting', 'armchair', '#78716c', 8]
  ];
  for (const [name, slug, description, icon, color, sort_order] of categories) {
    const result = run(
      'INSERT INTO categories (name, slug, description, icon, color, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      [name, slug, description, icon, color, sort_order]
    );
    categoryIds[slug] = Number(result.lastInsertRowid);
  }

  run('INSERT INTO admins (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)', [
    'Fixora Admin',
    'admin@fixora.com',
    hash('admin123'),
    now()
  ]);

  const userIds = {};
  const users = [
    ['Rohit Sharma', 'demo@fixora.com', '9876543210', 'demo123', 'customer', '12 Elm Street, Delhi', 'Delhi', '110001'],
    ['Priya Sharma', 'priya@fixora.com', '9810000001', 'provider123', 'provider', '42 Lake Road, Delhi', 'Delhi', '110002'],
    ['Ananya Iyer', 'ananya@fixora.com', '9810000002', 'provider123', 'provider', '8 Garden Avenue, Delhi', 'Delhi', '110003'],
    ['Meera Nair', 'meera@fixora.com', '9810000003', 'provider123', 'provider', '5 Green Park, Gurgaon', 'Gurgaon', '122001'],
    ['Rohan Verma', 'rohan@fixora.com', '9810000004', 'provider123', 'provider', '19 Market Line, Delhi', 'Delhi', '110004'],
    ['Arjun Mehta', 'arjun@fixora.com', '9810000005', 'provider123', 'provider', '77 Industrial Area, Noida', 'Noida', '201301'],
    ['Karan Patel', 'karan@fixora.com', '9810000006', 'provider123', 'provider', '3 Colony Road, Delhi', 'Delhi', '110005'],
    ['Simran Singh', 'simran@fixora.com', '9810000007', 'provider123', 'provider', '31 Stone Court, Delhi', 'Delhi', '110006']
  ];
  for (const [name, email, phone, password, role, address, city, pincode] of users) {
    const result = run(
      'INSERT INTO users (name, email, phone, password_hash, role, address, city, pincode, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [name, email, phone, hash(password), role, address, city, pincode, now()]
    );
    userIds[email] = Number(result.lastInsertRowid);
  }

  const providerIds = {};
  const providerData = [
    {
      email: 'priya@fixora.com',
      business_name: 'Priya Beauty Studio',
      category: 'salon-spa',
      experience: 6,
      city: 'Delhi',
      pincode: '110002',
      bio: 'Gentle haircuts, styling and beard care with 6 years of experience.',
      service_area: 'Delhi NCR',
      approved: 1,
      verification_status: 'verified',
      bank: ['1234567890', 'HDFC Bank', 'HDFC0000000', 'ABCDE1234F', 'Priya Sharma', 'priya@upi'],
      verified: { bank: 1, pan: 1, upi: 1 }
    },
    {
      email: 'ananya@fixora.com',
      business_name: 'Ananya Salon',
      category: 'beauty-grooming',
      experience: 4,
      city: 'Delhi',
      pincode: '110003',
      bio: 'Bridal and everyday grooming with a clean, comfortable studio.',
      service_area: 'South Delhi',
      approved: 1,
      verification_status: 'pending',
      bank: ['2345678901', 'SBI Bank', 'SBIN0000002', 'BBBC2345A', 'Ananya Iyer', 'ananya@upi'],
      verified: { bank: 1, pan: 0, upi: 1 }
    },
    {
      email: 'meera@fixora.com',
      business_name: 'Meera Cleaners',
      category: 'cleaning',
      experience: 8,
      city: 'Gurgaon',
      pincode: '122001',
      bio: 'Deep home cleaning, kitchens and bathrooms with eco-friendly products.',
      service_area: 'Delhi NCR',
      approved: 1,
      verification_status: 'verified',
      bank: ['9876543210', 'HDFC Bank', 'HDFC0000000', 'PQRST5678D', 'Meera Nair', 'meera@upi'],
      verified: { bank: 1, pan: 1, upi: 1 }
    },
    {
      email: 'rohan@fixora.com',
      business_name: 'Verma Electrical',
      category: 'electrical',
      experience: 5,
      city: 'Delhi',
      pincode: '110004',
      bio: 'Friendly electrician for repairs, installations and safety checks.',
      service_area: 'Delhi NCR',
      approved: 1,
      verification_status: 'pending',
      bank: ['1122334455', 'State Bank of India', 'SBIN0000001', 'ZZZZ1234A', 'Rohan Verma', 'rohan@upi'],
      verified: { bank: 1, pan: 0, upi: 0 }
    },
    {
      email: 'arjun@fixora.com',
      business_name: 'Arjun Appliances',
      category: 'appliance-repair',
      experience: 7,
      city: 'Noida',
      pincode: '201301',
      bio: 'AC and appliance repair with genuine parts and clear pricing.',
      service_area: 'Noida & Greater Noida',
      approved: 1,
      verification_status: 'verified',
      bank: ['3456789012', 'Axis Bank', 'AXIS0000003', 'CCCCC2345C', 'Arjun Mehta', 'arjun@upi'],
      verified: { bank: 1, pan: 1, upi: 1 }
    },
    {
      email: 'karan@fixora.com',
      business_name: 'Karan Pest Control',
      category: 'pest-control',
      experience: 3,
      city: 'Delhi',
      pincode: '110005',
      bio: 'Safe pest treatment for homes and small businesses.',
      service_area: 'Delhi',
      approved: 0,
      verification_status: 'pending',
      bank: [],
      verified: { bank: 0, pan: 0, upi: 0 }
    },
    {
      email: 'simran@fixora.com',
      business_name: 'Simran Furniture',
      category: 'furniture',
      experience: 6,
      city: 'Delhi',
      pincode: '110006',
      bio: 'Furniture assembly, repair and repositioning for homes and offices.',
      service_area: 'Delhi NCR',
      approved: 1,
      verification_status: 'verified',
      bank: ['4567890123', 'ICICI Bank', 'ICIC0000004', 'DDDDD3456D', 'Simran Singh', 'simran@upi'],
      verified: { bank: 1, pan: 1, upi: 1 }
    }
  ];

  for (const p of providerData) {
    const [bankAccount, bankName, bankIfsc, panNumber, panName, upiId] = p.bank;
    const result = run(
      `INSERT INTO providers
       (user_id, business_name, category_id, experience, city, pincode, bio, service_area,
        is_approved, verification_status, bank_account, bank_name, bank_ifsc, pan_number, pan_name, upi_id,
        bank_verified, pan_verified, upi_verified, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userIds[`${p.email}`],
        p.business_name,
        categoryIds[p.category],
        p.experience,
        p.city,
        p.pincode,
        p.bio,
        p.service_area,
        p.approved,
        p.verification_status,
        bankAccount || null,
        bankName || null,
        bankIfsc || null,
        panNumber || null,
        panName || null,
        upiId || null,
        p.verified.bank,
        p.verified.pan,
        p.verified.upi,
        now()
      ]
    );
    providerIds[p.email] = Number(result.lastInsertRowid);
  }

  const services = [
    {
      slug: 'haircut-men', title: 'Haircut for Men', category: 'salon-spa', provider: 'priya@fixora.com',
      price: 300, duration: 30, icon: 'sparkles', featured: 1, rating: 4.7, reviews: 18,
      description: 'Professional haircut, trim and styling for men. Includes a quick consultation.'
    },
    {
      slug: 'haircut-women', title: 'Haircut for Women', category: 'salon-spa', provider: 'priya@fixora.com',
      price: 500, duration: 45, icon: 'sparkles', featured: 0, rating: 4.5, reviews: 12,
      description: 'Women\'s haircut with blow-dry and styling tailored to your hair type.'
    },
    {
      slug: 'hair-spa', title: 'Hair Spa Treatment', category: 'salon-spa', provider: 'priya@fixora.com',
      price: 800, duration: 60, icon: 'sparkles', featured: 0, rating: 4.8, reviews: 9,
      description: 'Relaxing hair spa cleanse, conditioning and massage for shiny hair.'
    },
    {
      slug: 'beard-styling', title: 'Beard Styling', category: 'salon-spa', provider: 'priya@fixora.com',
      price: 200, duration: 20, icon: 'sparkles', featured: 0, rating: 4.6, reviews: 6,
      description: 'Beard trim, shape and styling for a neat, well-groomed look.'
    },
    {
      slug: 'facial-cleanup', title: 'Facial Cleanup', category: 'beauty-grooming', provider: 'ananya@fixora.com',
      price: 600, duration: 45, icon: 'flower2', featured: 1, rating: 4.7, reviews: 15,
      description: 'Classic facial with cleansing, exfoliation, moisturizing and lip care.'
    },
    {
      slug: 'bridal-makeup', title: 'Bridal Makeup', category: 'beauty-grooming', provider: 'ananya@fixora.com',
      price: 5000, duration: 120, icon: 'flower2', featured: 0, rating: 4.9, reviews: 4,
      description: 'Long-lasting bridal makeup and hairstyling for your big day.'
    },
    {
      slug: 'full-home-cleaning', title: 'Full Home Cleaning', category: 'cleaning', provider: 'meera@fixora.com',
      price: 2500, duration: 240, icon: 'sparkles', featured: 1, rating: 5, reviews: 1,
      description: 'Complete deep cleaning of the home, including kitchen, bathrooms and floors.'
    },
    {
      slug: 'kitchen-cleaning', title: 'Kitchen Cleaning', category: 'cleaning', provider: 'meera@fixora.com',
      price: 1200, duration: 120, icon: 'sparkles', featured: 0, rating: 4.6, reviews: 8,
      description: 'Deep cleaning of kitchen counters, cabinets, tiles and appliances.'
    },
    {
      slug: 'bathroom-cleaning', title: 'Bathroom Cleaning', category: 'cleaning', provider: 'meera@fixora.com',
      price: 800, duration: 90, icon: 'sparkles', featured: 0, rating: 4.4, reviews: 5,
      description: 'Descaling and deep cleaning of bathrooms, fittings and tiles.'
    },
    {
      slug: 'electrician-visit', title: 'Electrician Visit', category: 'electrical', provider: 'rohan@fixora.com',
      price: 300, duration: 45, icon: 'zap', featured: 1, rating: 4.5, reviews: 10,
      description: 'Electrical repair and installation with a safe, checked workmanship.'
    },
    {
      slug: 'fan-installation', title: 'Fan Installation', category: 'electrical', provider: 'rohan@fixora.com',
      price: 400, duration: 60, icon: 'zap', featured: 0, rating: 4.3, reviews: 7,
      description: 'Ceiling and table fan installation with grounding checks.'
    },
    {
      slug: 'ac-repair', title: 'AC Repair', category: 'appliance-repair', provider: 'arjun@fixora.com',
      price: 500, duration: 60, icon: 'wrench', featured: 1, rating: 4.8, reviews: 14,
      description: 'Diagnose and repair AC not-cooling, noise and electrical issues.'
    },
    {
      slug: 'ac-gas-refill', title: 'AC Gas Refill', category: 'appliance-repair', provider: 'arjun@fixora.com',
      price: 1500, duration: 90, icon: 'wrench', featured: 0, rating: 4.6, reviews: 6,
      description: 'AC gas leak check, refill and pressure testing by a certified technician.'
    },
    {
      slug: 'pest-control', title: 'Pest Control Treatment', category: 'pest-control', provider: 'karan@fixora.com',
      price: 2000, duration: 180, icon: 'bug', featured: 0, rating: 0, reviews: 0,
      description: 'Full pest control treatment for ants, cockroaches, termites and more.',
      approval_status: 'pending'
    },
    {
      slug: 'furniture-assembly', title: 'Furniture Assembly', category: 'furniture', provider: 'simran@fixora.com',
      price: 500, duration: 60, icon: 'armchair', featured: 0, rating: 4.5, reviews: 9,
      description: 'Flat-pack furniture assembly with the required tools and care.'
    }
  ];

  for (const s of services) {
    run(
      `INSERT INTO services
       (category_id, provider_id, title, slug, description, price, duration_min, icon,
        approval_status, featured, rating, review_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        categoryIds[s.category],
        providerIds[s.provider],
        s.title,
        s.slug,
        s.description,
        s.price,
        s.duration,
        s.icon,
        s.approval_status || 'approved',
        s.featured || 0,
        s.rating || 0,
        s.reviews || 0,
        now()
      ]
    );
  }

  const wallets = [
    ['priya@fixora.com', 500, 0, 500],
    ['ananya@fixora.com', 200, 0, 500],
    ['meera@fixora.com', 1750, 840, 2750],
    ['rohan@fixora.com', 300, 280, 1080],
    ['arjun@fixora.com', 450, 0, 450],
    ['karan@fixora.com', 0, 0, 0],
    ['simran@fixora.com', 620, 0, 620]
  ];
  for (const [email, available, pending, total] of wallets) {
    run(
      'INSERT INTO wallets (provider_id, available, pending, total_earnings, updated_at) VALUES (?, ?, ?, ?, ?)',
      [providerIds[`${email}`], available, pending, total, now()]
    );
  }

  const qrData = await makeUpiQr(300, 'priya@upi', 'Haircut for Men booking');
  const createdAt = (hours) => new Date(Date.now() - hours * 3600000).toISOString();

  const bookings = [
    {
      userId: userIds['demo@fixora.com'],
      serviceSlug: 'full-home-cleaning',
      providerEmail: 'meera@fixora.com',
      address: '12 Elm Street, Delhi 110001',
      date: todayISO(-7),
      time: '10:00 AM - 12:00 PM',
      notes: 'Deep clean including kitchen and bathrooms',
      status: 'completed',
      paymentMethod: 'card',
      paymentStatus: 'paid',
      earnings: 1750,
      paymentAmount: 2500,
      paymentStatus2: 'paid',
      transaction: 'TXN-CARD-1001',
      createdHoursAgo: 192,
      paidHoursAgo: 168
    },
    {
      userId: userIds['demo@fixora.com'],
      serviceSlug: 'kitchen-cleaning',
      providerEmail: 'meera@fixora.com',
      address: '12 Elm Street, Delhi 110001',
      date: todayISO(0),
      time: '04:00 PM - 06:00 PM',
      notes: 'Kitchen counter and tiles',
      status: 'in_progress',
      paymentMethod: 'upi',
      paymentStatus: 'paid',
      earnings: 840,
      paymentAmount: 1200,
      transaction: 'TXN-UPI-2001',
      createdHoursAgo: 2,
      paidHoursAgo: 2
    },
    {
      userId: userIds['demo@fixora.com'],
      serviceSlug: 'haircut-men',
      providerEmail: 'priya@fixora.com',
      address: '12 Elm Street, Delhi 110001',
      date: todayISO(2),
      time: '10:00 AM - 11:00 AM',
      notes: "Men's haircut and beard trim",
      status: 'pending',
      paymentMethod: 'upi',
      paymentStatus: 'pending',
      earnings: 0,
      paymentAmount: 300,
      transaction: null,
      createdHoursAgo: 0.4,
      qrData
    },
    {
      userId: userIds['demo@fixora.com'],
      serviceSlug: 'fan-installation',
      providerEmail: 'rohan@fixora.com',
      address: '12 Elm Street, Delhi 110001',
      date: todayISO(1),
      time: '11:00 AM - 01:00 PM',
      notes: 'Ceiling fan installation',
      status: 'accepted',
      paymentMethod: 'card',
      paymentStatus: 'paid',
      earnings: 280,
      paymentAmount: 400,
      transaction: 'TXN-CARD-1002',
      createdHoursAgo: 24,
      paidHoursAgo: 23
    }
  ];

  const serviceIds = {};
  for (const row of all('SELECT id, slug FROM services')) serviceIds[row.slug] = row.id;

  bookings.forEach((b) => {
    const result = run(
      `INSERT INTO bookings
       (user_id, service_id, provider_id, address, city, pincode, booking_date, time_slot, notes,
        status, payment_method, payment_status, provider_earnings, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        b.userId,
        serviceIds[b.serviceSlug],
        providerIds[`${b.providerEmail}`],
        b.address,
        'Delhi',
        '110001',
        b.date,
        b.time,
        b.notes,
        b.status,
        b.paymentMethod,
        b.paymentStatus,
        b.earnings,
        createdAt(b.createdHoursAgo)
      ]
    );
    const bookingId = Number(result.lastInsertRowid);
    run(
      `INSERT INTO payments
       (booking_id, user_id, provider_id, amount, method, qr_data, status, transaction_id, created_at, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bookingId,
        b.userId,
        providerIds[`${b.providerEmail}`],
        b.paymentAmount,
        b.paymentMethod,
        b.qrData || null,
        b.paymentStatus2 || b.paymentStatus,
        b.transaction,
        createdAt(b.createdHoursAgo),
        b.paymentStatus === 'paid' ? createdAt(b.paidHoursAgo) : null
      ]
    );
  });

  const approvedWithdrawal = (providerEmail, amount, status, createdAgo, processedAgo, reason = null) => {
    const commission = Math.round((amount * 30) / 100);
    const result = run(
      `INSERT INTO withdrawals
       (provider_id, amount, commission, net_amount, status, bank_account, bank_name, bank_ifsc, upi_id,
        rejection_reason, created_at, processed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        providerIds[`${providerEmail}`],
        amount,
        commission,
        amount - commission,
        status,
        '9876543210',
        'HDFC Bank',
        'HDFC0000000',
        'meera@upi',
        reason,
        createdAt(createdAgo),
        processedAgo != null ? createdAt(processedAgo) : null
      ]
    );
    const id = Number(result.lastInsertRowid);
    if (status === 'approved') {
      run(
        'INSERT INTO company_earnings (withdrawal_id, provider_id, amount, commission_pct, type, created_at) VALUES (?, ?, ?, 30, ?, ?)',
        [id, providerIds[`${providerEmail}`], commission, 'withdrawal_commission', createdAt(processedAgo)]
      );
    }
    return id;
  };

  approvedWithdrawal('meera@fixora.com', 1000, 'approved', 240, 216);
  approvedWithdrawal('ananya@fixora.com', 300, 'approved', 120, 96);
  approvedWithdrawal('rohan@fixora.com', 500, 'pending', 24, null);

  run(
    'INSERT INTO reviews (booking_id, user_id, provider_id, service_id, rating, title, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [
      1,
      userIds['demo@fixora.com'],
      providerIds['meera@fixora.com'],
      serviceIds['full-home-cleaning'],
      5,
      'Spotless, on time',
      'Meera was thorough and friendly. The kitchen and bathroom look brand new.',
      createdAt(156)
    ]
  );

  notify(
    userIds['demo@fixora.com'],
    'Complete your UPI payment',
    'Your Haircut for Men booking is pending payment. Scan the QR to continue.',
    'payment'
  );
  notify(
    userIds['demo@fixora.com'],
    'Thank you for your review',
    'We are glad you had a great experience with Meera Cleaners.',
    'review'
  );
  const userIdForProvider = (providerId) =>
    get('SELECT user_id FROM providers WHERE id = ?', [providerId]).user_id;

  notify(
    userIds['demo@fixora.com'],
    'Complete your UPI payment',
    'Your Haircut for Men booking is pending payment. Scan the QR to continue.',
    'payment'
  );
  notify(
    userIds['demo@fixora.com'],
    'Thank you for your review',
    'We are glad you had a great experience with Meera Cleaners.',
    'review'
  );
  notify(
    userIdForProvider(providerIds['meera@fixora.com']),
    'New job assigned',
    'You have a new kitchen cleaning job today at 04:00 PM.',
    'booking'
  );
  notify(
    userIdForProvider(providerIds['meera@fixora.com']),
    'New 5-star review',
    'Your service earned a glowing review from a customer.',
    'review'
  );
  notify(
    userIdForProvider(providerIds['rohan@fixora.com']),
    'Withdrawal request received',
    'Your withdrawal request is waiting for admin approval.',
    'wallet'
  );

  console.log('Seeded Fixora demo database with categories, services, providers, bookings and earnings.');
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Seed failed:', error);
      process.exit(1);
    });
}

module.exports = { seedDatabase };