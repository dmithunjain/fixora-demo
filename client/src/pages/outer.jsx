import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  CreditCard,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Wallet,
  UserPlus
} from 'lucide-react';
import { api, money } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Avatar, Badge, PageHeader, ServiceIcon, ServiceCard, Spinner } from '../components/ui';

export function Landing() {
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api('/services?limit=8').then((data) => setServices(data.items)).catch(() => {});
    api('/categories').then((data) => setCategories(data.categories)).catch(() => {});
  }, []);

  const featured = services.filter((service) => service.featured).slice(0, 3);
  const displayServices = featured.length ? featured : services.slice(0, 3);

  const submitSearch = (event) => {
    event.preventDefault();
    navigate(`/services?q=${encodeURIComponent(query)}`);
  };

  return (
    <div className="landing">
      <header className="public-header">
        <div className="container public-header-inner">
          <Link to="/" className="logo">
            <span className="logo-mark">
              <Sparkles className="w-5 h-5" />
            </span>
            <span className="logo-text">
              <strong>Fixora</strong>
              <small>home services</small>
            </span>
          </Link>
          <nav>
            <a href="#services">Services</a>
            <a href="#how">How it works</a>
            <a href="#demo">Demo access</a>
          </nav>
          <div className="public-header-actions">
            <Link className="btn btn-ghost" to="/login">
              Login
            </Link>
            <Link className="btn btn-primary" to="/register">
              Get started
            </Link>
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <Badge tone="violet">
              <ShieldCheck size={14} /> Verified professionals
            </Badge>
            <h1>
              Home services, <span>simplified.</span>
            </h1>
            <p className="hero-subtitle">
              Book trusted cleaners, technicians, beauticians and more. Compare providers, pay securely, and manage
              every job from one place.
            </p>
            <form className="hero-search" onSubmit={submitSearch}>
              <Search size={20} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search services, e.g. deep cleaning or AC repair"
              />
              <button className="btn btn-primary" type="submit">
                Search
              </button>
            </form>
            <div className="hero-trust">
              <span><Star size={15} fill="currentColor" /> 4.8 average rating</span>
              <span><Users size={15} /> 7 verified demo professionals</span>
              <span><CreditCard size={15} /> UPI, card or COD</span>
            </div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="hero-orb hero-orb-one" />
            <div className="hero-orb hero-orb-two" />
            <div className="hero-card hero-card-main">
              <div className="hero-card-top">
                <span className="live-dot" /> Booking confirmed
              </div>
              <div className="hero-card-illustration">
                <span className="hero-card-icon">
                  <Sparkles className="w-8 h-8" />
                </span>
                <div>
                  <strong>Meera Cleaners</strong>
                  <p>Full home cleaning · today, 10:00 AM</p>
                </div>
              </div>
              <div className="hero-card-progress">
                <div className="progress-track"><span /></div>
                <p>Provider is on the way</p>
              </div>
            </div>
            <div className="hero-card hero-card-small hero-card-small-one">
              <Wallet size={20} />
              <div>
                <strong>Wallet balance</strong>
                <p>₹2,590 available</p>
              </div>
            </div>
            <div className="hero-card hero-card-small hero-card-small-two">
              <BadgeCheck size={20} />
              <div>
                <strong>KYC verified</strong>
                <p>Bank, PAN and UPI checked</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="categories">
        <div className="container">
          <div className="section-heading">
            <div>
              <Badge tone="blue">Browse by need</Badge>
              <h2>What do you need today?</h2>
              <p>Choose a category to discover trusted professionals and services.</p>
            </div>
          </div>
          <div className="category-grid">
            {categories.map((category) => (
              <Link
                to={`/customer/services?category=${encodeURIComponent(category.slug)}`}
                key={category.id}
                className="category-card"
                style={{ '--category-color': category.color || '#e0e7ff' }}
              >
                <span className="category-icon">
                  <ServiceIcon name={category.icon} className="w-6 h-6" />
                </span>
                <strong>{category.name}</strong>
                <span>{category.service_count || 0} services</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-tint" id="services">
        <div className="container">
          <div className="section-heading row">
            <div>
              <Badge tone="violet">Popular services</Badge>
              <h2>Book with confidence</h2>
              <p>Every listing shows pricing, timing, provider details and ratings.</p>
            </div>
            <Link className="btn btn-ghost" to="/customer/services">
              View all services <ArrowRight size={17} />
            </Link>
          </div>
          <div className="service-grid">
            {displayServices.map((service) => (
              <ServiceCard service={service} key={service.id} />
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="how">
        <div className="container">
          <div className="section-heading center">
            <Badge tone="emerald">How it works</Badge>
            <h2>Three simple steps</h2>
            <p>From search to review, Fixora keeps the process transparent.</p>
          </div>
          <div className="steps-grid">
            <div className="step-card">
              <span className="step-number">01</span>
              <Search size={24} />
              <h3>Find your service</h3>
              <p>Search by keyword or browse categories, compare prices and provider ratings.</p>
            </div>
            <div className="step-card">
              <span className="step-number">02</span>
              <CalendarIcon />
              <h3>Book and pay</h3>
              <p>Choose a date and time slot, then pay via UPI, card or cash on service.</p>
            </div>
            <div className="step-card">
              <span className="step-number">03</span>
              <Check size={24} />
              <h3>Relax and review</h3>
              <p>Track the job, receive notifications, and rate your provider when done.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-tint" id="demo">
        <div className="container">
          <div className="section-heading center">
            <Badge tone="amber">Demo access</Badge>
            <h2>Explore all three portals</h2>
            <p>Use these seeded accounts to walk through the full customer, provider and admin flow.</p>
          </div>
          <div className="demo-grid">
            <div className="demo-card">
              <span className="demo-icon blue"><Users size={22} /></span>
              <h3>Customer</h3>
              <p>Browse, book, pay, review and track bookings.</p>
              <code>demo@fixora.com / demo123</code>
              <Link className="btn btn-outline btn-block" to="/login?role=customer">Login as customer</Link>
            </div>
            <div className="demo-card">
              <span className="demo-icon cyan"><BadgeCheck size={22} /></span>
              <h3>Provider</h3>
              <p>Manage jobs, KYC details, wallet and withdrawals.</p>
              <code>meera@fixora.com / provider123</code>
              <Link className="btn btn-outline btn-block" to="/login?role=provider">Login as provider</Link>
            </div>
            <div className="demo-card">
              <span className="demo-icon violet"><ShieldCheck size={22} /></span>
              <h3>Admin</h3>
              <p>Approvals, payments, withdrawals and platform earnings.</p>
              <code>admin@fixora.com / admin123</code>
              <Link className="btn btn-outline btn-block" to="/login?role=admin">Login as admin</Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="public-footer">
        <div className="container footer-inner">
          <div>
            <Link to="/" className="logo">
              <span className="logo-mark"><Sparkles className="w-5 h-5" /></span>
              <span className="logo-text"><strong>Fixora</strong><small>home services</small></span>
            </Link>
            <p>A mini full-stack marketplace demo built with React, Express and SQLite.</p>
          </div>
          <div className="footer-links">
            <Link to="/customer/services">Services</Link>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} Fixora Demo. For educational purposes.</span>
          <span>Built as a practical demonstration.</span>
        </div>
      </footer>
    </div>
  );
}

function CalendarIcon() {
  return <Clock size={24} />;
}

export function LoginPage() {
  const [role, setRole] = useState('customer');
  const [email, setEmail] = useState('demo@fixora.com');
  const [password, setPassword] = useState('demo123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const nextRole = params.get('role');
    if (nextRole === 'admin' || nextRole === 'provider' || nextRole === 'customer') setRole(nextRole);
  }, [location.search]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data =
        role === 'admin'
          ? await api('/admin/login', { method: 'POST', body: { email, password } })
          : await api('/auth/login', { method: 'POST', body: { email, password } });
      login(data);
      navigate(role === 'admin' ? '/admin' : role === 'provider' ? '/provider' : '/customer', { replace: true });
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-panel">
        <Link to="/" className="logo logo-light">
          <span className="logo-mark"><Sparkles className="w-5 h-5" /></span>
          <span className="logo-text"><strong>Fixora</strong><small>home services</small></span>
        </Link>
        <div className="auth-copy">
          <Badge tone="violet">Welcome back</Badge>
          <h1>Sign in to Fixora</h1>
          <p>Manage bookings, jobs, payments and withdrawals in one place.</p>
        </div>
        <div className="role-tabs">
          {[
            { id: 'customer', label: 'Customer' },
            { id: 'provider', label: 'Provider' },
            { id: 'admin', label: 'Admin' }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`role-tab ${role === item.id ? 'active' : ''}`}
              onClick={() => setRole(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <form className="form" onSubmit={submit}>
          <label>
            <span>Email</span>
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label>
            <span>Password</span>
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error && <div className="alert alert-error">{error}</div>}
          <button className="btn btn-primary btn-block btn-lg" disabled={loading}>
            {loading ? <><Loader2 className="spin" size={18} /> Signing in...</> : 'Sign in'}
          </button>
        </form>
        <div className="auth-demo">
          <strong>Demo credentials</strong>
          <div className="demo-creds">
            <span>Customer</span>
            <code>demo@fixora.com / demo123</code>
            <span>Provider</span>
            <code>meera@fixora.com / provider123</code>
            <span>Admin</span>
            <code>admin@fixora.com / admin123</code>
          </div>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              if (role === 'admin') {
                setEmail('admin@fixora.com');
                setPassword('admin123');
              } else if (role === 'provider') {
                setEmail('meera@fixora.com');
                setPassword('provider123');
              } else {
                setEmail('demo@fixora.com');
                setPassword('demo123');
              }
            }}
          >
            Fill demo credentials
          </button>
        </div>
        <p className="auth-switch">
          New to Fixora? <Link to="/register">Create an account</Link>
        </p>
      </div>
      <div className="auth-aside">
        <div className="auth-aside-inner">
          <Badge tone="emerald"><ShieldCheck size={14} /> Secure demo</Badge>
          <h2>One marketplace, three portals.</h2>
          <p>Customers book providers, providers manage jobs and earnings, and admins keep approvals, payments and withdrawals on track.</p>
          <div className="auth-mini-list">
            <div><Check size={16} /> JWT-secured APIs</div>
            <div><Check size={16} /> Provider wallet with commission</div>
            <div><Check size={16} /> KYC and approval workflows</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const [role, setRole] = useState('customer');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: 'demo123',
    address: '',
    city: 'Delhi',
    pincode: '110001',
    business_name: '',
    category_id: '',
    experience: 2,
    bio: ''
  });
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api('/categories').then((data) => setCategories(data.categories)).catch(() => {});
  }, []);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        ...form,
        role,
        phone: form.phone || undefined,
        address: role === 'customer' ? form.address : undefined,
        city: form.city,
        pincode: form.pincode
      };
      if (role === 'customer') {
        delete payload.business_name;
        delete payload.category_id;
        delete payload.experience;
        delete payload.bio;
      }
      const data = await api('/auth/register', { method: 'POST', body: payload });
      login(data);
      navigate(role === 'provider' ? '/provider' : '/customer', { replace: true });
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page register-page">
      <div className="auth-panel">
        <Link to="/" className="logo logo-light">
          <span className="logo-mark"><Sparkles className="w-5 h-5" /></span>
          <span className="logo-text"><strong>Fixora</strong><small>home services</small></span>
        </Link>
        <div className="auth-copy">
          <Badge tone="blue">Create account</Badge>
          <h1>Join Fixora</h1>
          <p>Register as a customer or a service provider in under a minute.</p>
        </div>
        <div className="role-tabs">
          <button type="button" className={`role-tab ${role === 'customer' ? 'active' : ''}`} onClick={() => setRole('customer')}>
            I need a service
          </button>
          <button type="button" className={`role-tab ${role === 'provider' ? 'active' : ''}`} onClick={() => setRole('provider')}>
            I am a provider
          </button>
        </div>
        <form className="form" onSubmit={submit}>
          <div className="form-grid">
            <label>
              <span>Full name</span>
              <input value={form.name} onChange={update('name')} required />
            </label>
            <label>
              <span>Email</span>
              <input type="email" value={form.email} onChange={update('email')} required />
            </label>
            <label>
              <span>Phone</span>
              <input value={form.phone} onChange={update('phone')} />
            </label>
            <label>
              <span>Password</span>
              <input type="password" value={form.password} onChange={update('password')} minLength={6} required />
            </label>
            {role === 'provider' && (
              <>
                <label>
                  <span>Business name</span>
                  <input value={form.business_name} onChange={update('business_name')} required />
                </label>
                <label>
                  <span>Service category</span>
                  <select value={form.category_id} onChange={update('category_id')} required>
                    <option value="">Select category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Experience (years)</span>
                  <input type="number" min="0" value={form.experience} onChange={update('experience')} />
                </label>
                <label>
                  <span>City</span>
                  <input value={form.city} onChange={update('city')} required />
                </label>
                <label>
                  <span>Pincode</span>
                  <input value={form.pincode} onChange={update('pincode')} required />
                </label>
                <label className="span-two">
                  <span>Bio</span>
                  <textarea rows={3} value={form.bio} onChange={update('bio')} placeholder="Tell customers about your work" />
                </label>
              </>
            )}
            {role === 'customer' && (
              <>
                <label className="span-two">
                  <span>Address</span>
                  <input value={form.address} onChange={update('address')} placeholder="Street, area" />
                </label>
              </>
            )}
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          <button className="btn btn-primary btn-block btn-lg" disabled={loading}>
            {loading ? <><Loader2 className="spin" size={18} /> Creating account...</> : 'Create account'}
          </button>
        </form>
        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
      <div className="auth-aside">
        <div className="auth-aside-inner">
          <Badge tone="emerald"><UserPlus size={16} /> New here?</Badge>
          <h2>Start with a demo account.</h2>
          <p>You can register a new customer or provider profile. Provider profiles stay pending until an admin approves them.</p>
          <div className="auth-mini-list">
            <div><Check size={16} /> Instant customer access</div>
            <div><Check size={16} /> Provider KYC submission</div>
            <div><Check size={16} /> Wallet and withdrawal workflow</div>
          </div>
        </div>
      </div>
    </div>
  );
}