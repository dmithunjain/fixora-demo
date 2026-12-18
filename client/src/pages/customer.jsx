import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  ShieldCheck,
  Search,
  Smartphone,
  Star,
  Wallet,
  X
} from 'lucide-react';
import { api, dateLabel, durationLabel, money, statusLabel } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  Avatar,
  Badge,
  Empty,
  PageHeader,
  ServiceIcon,
  ServiceCard,
  Spinner,
  Stars,
  StatusBadge,
  useToast
} from '../components/ui';

const timeSlots = ['09:00 AM - 11:00 AM', '11:00 AM - 01:00 PM', '04:00 PM - 06:00 PM', '06:00 PM - 08:00 PM'];
const today = new Date().toISOString().slice(0, 10);

export function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');

  useEffect(() => {
    api('/categories').then((data) => setCategories(data.categories)).catch(() => {});
  }, []);

  useEffect(() => {
    setSearchParams({ ...(search ? { q: search } : {}), ...(category ? { category } : {}) }, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let active = true;
    setLoading(true);
    api(`/services?limit=100&search=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}`)
      .then((data) => {
        if (!active) return;
        setServices(data.items);
        setTotal(data.total);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [search, category]);

  return (
    <div>
      <section className="page-hero">
        <div className="container">
          <Badge tone="blue">Service marketplace</Badge>
          <h1>Find the right professional</h1>
          <p>Search by service or browse categories. Compare prices, timing and provider ratings before you book.</p>
          <div className="search-bar large">
            <Search size={20} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search services..."
            />
            {search && (
              <button className="icon-btn" onClick={() => setSearch('')} aria-label="Clear search">
                <X size={17} />
              </button>
            )}
          </div>
        </div>
      </section>
      <div className="container">
        <div className="category-filter-strip">
          <button
            className={`chip ${!category ? 'active' : ''}`}
            onClick={() => setCategory('')}
          >
            All services
          </button>
          {categories.map((item) => (
            <button
              key={item.id}
              className={`chip ${category === String(item.id) || category === item.slug ? 'active' : ''}`}
              onClick={() => setCategory(category === item.slug || category === String(item.id) ? '' : item.slug)}
            >
              <ServiceIcon name={item.icon} className="w-4 h-4" />
              {item.name}
            </button>
          ))}
        </div>
        <div className="list-meta">
          <span>{total} service{total === 1 ? '' : 's'} found</span>
          {search && <span>Search: “{search}”</span>}
        </div>
        {loading ? (
          <div className="center-screen compact">
            <Spinner label="Loading services..." />
          </div>
        ) : services.length === 0 ? (
          <Empty
            title="No services found"
            hint="Try a different keyword or clear the category filter."
            action={<Link className="btn btn-primary" to="/customer/services">Clear filters</Link>}
          />
        ) : (
          <div className="service-grid">
            {services.map((service) => (
              <ServiceCard service={service} key={service.id} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [service, setService] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api(`/services/${id}`)
      .then((data) => setService(data.service))
      .catch(() => navigate('/customer/services', { replace: true }))
      .finally(() => setLoading(false));
    api('/reviews/service/' + id)
      .then((data) => setReviews(data.items))
      .catch(() => setReviews([]));
  }, [id, navigate]);

  if (loading) {
    return (
      <div className="container">
        <Spinner label="Loading service..." />
      </div>
    );
  }
  if (!service) return null;

  const canBook = user?.role === 'customer';

  return (
    <div>
      <div className="container">
        <Link to="/customer/services" className="back-link">
          <ArrowLeft size={16} /> Back to services
        </Link>
        <div className="detail-layout">
          <div className="detail-main">
            <div
              className="detail-hero"
              style={{ background: `linear-gradient(135deg, ${service.category.color || '#e0e7ff'} 0%, #ffffff 100%)` }}
            >
              <span className="detail-hero-icon">
                <ServiceIcon name={service.icon} className="w-12 h-12" />
              </span>
              <div>
                <Badge tone="violet">{service.category.name}</Badge>
                <h1>{service.title}</h1>
                <p>{descriptionPreview(service.description)}</p>
              </div>
            </div>

            <section className="panel">
              <div className="panel-heading">
                <h2>About this service</h2>
                <StatusBadge value={service.approval_status} />
              </div>
              <p>{service.description}</p>
              <div className="detail-facts">
                <div><Clock size={18} /><span><strong>{durationLabel(service.duration_min)}</strong><small>Estimated duration</small></span></div>
                <div><BadgeCheck size={18} /><span><strong>Verified provider</strong><small>Admin approved profile</small></span></div>
                <div><Star size={18} /><span><strong>{service.rating || 'New'}</strong><small>{service.review_count || 0} reviews</small></span></div>
              </div>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <h2>Provider</h2>
              </div>
              <div className="provider-card">
                <Avatar name={service.provider?.business_name || 'Fixora expert'} size="lg" />
                <div>
                  <strong>{service.provider?.business_name || 'Fixora expert'}</strong>
                  <p>{service.provider?.city || 'Delhi NCR'} · {service.provider?.experience || 0} years experience</p>
                  <Stars value={service.provider?.rating || 0} count={service.provider?.review_count} />
                </div>
                <Badge tone={service.provider ? 'emerald' : 'amber'}>
                  {service.provider ? 'Available' : 'Assignment pending'}
                </Badge>
              </div>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <h2>Reviews</h2>
                <span className="muted">{reviews.length} review(s)</span>
              </div>
              {reviews.length === 0 ? (
                <Empty title="No reviews yet" hint="Completed bookings can be reviewed by customers." icon={Star} />
              ) : (
                <div className="review-list">
                  {reviews.map((review) => (
                    <div className="review-item" key={review.id}>
                      <div className="review-head">
                        <Avatar name={review.user.name} />
                        <div>
                          <strong>{review.user.name}</strong>
                          <Stars value={review.rating} />
                        </div>
                        <span className="muted small">{dateLabel(review.created_at)}</span>
                      </div>
                      {review.title && <h4>{review.title}</h4>}
                      {review.comment && <p>{review.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="detail-aside">
            <div className="panel sticky-panel">
              <h2>Booking price</h2>
              <div className="price-row">
                <span>Service price</span>
                <strong>{money(service.price)}</strong>
              </div>
              <div className="price-row">
                <span>Duration</span>
                <span>{durationLabel(service.duration_min)}</span>
              </div>
              <div className="price-row total">
                <span>Total</span>
                <strong>{money(service.price)}</strong>
              </div>
              <p className="muted small">Payment options: UPI, card or cash on service. No hidden fees at checkout.</p>
              <button
                className="btn btn-primary btn-block btn-lg"
                disabled={!canBook}
                onClick={() => (canBook ? navigate(`/checkout/${service.id}`) : navigate('/login?role=customer'))}
              >
                {canBook ? 'Proceed to booking' : 'Login as customer'}
              </button>
              {!canBook && <p className="small muted center">This demo booking flow is available to customer accounts.</p>}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function descriptionPreview(description) {
  if (!description) return 'A reliable service scheduled at a time that works for you.';
  return description.length > 180 ? `${description.slice(0, 180)}...` : description;
}

export function CheckoutPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    date: today,
    timeSlot: timeSlots[0],
    address: user?.address || '',
    city: user?.city || 'Delhi',
    pincode: user?.pincode || '110001',
    notes: '',
    paymentMethod: 'upi'
  });
  const [card, setCard] = useState({ number: '', name: '', expiry: '', cvc: '' });

  useEffect(() => {
    api(`/services/${id}`)
      .then((data) => setService(data.service))
      .catch(() => navigate('/customer/services', { replace: true }))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const createBooking = async (event) => {
    event.preventDefault();
    setError('');
    if (!form.date || form.date < today) {
      setError('Choose a booking date today or in the future.');
      return;
    }
    if (!form.address.trim() || !form.city.trim() || !form.pincode.trim()) {
      setError('Address, city and pincode are required.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await api('/bookings', {
        method: 'POST',
        body: {
          serviceId: Number(id),
          date: form.date,
          timeSlot: form.timeSlot,
          address: form.address,
          city: form.city,
          pincode: form.pincode,
          notes: form.notes,
          paymentMethod: form.paymentMethod
        }
      });
      setBooking(data.booking);
    } catch (error) {
      setError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const pay = async () => {
    setError('');
    setSubmitting(true);
    try {
      const payload = form.paymentMethod === 'card' ? { card } : {};
      const data = await api(`/bookings/${booking.id}/pay`, { method: 'POST', body: payload });
      setBooking(data.booking);
      toast('Payment successful. Your booking is confirmed.');
    } catch (error) {
      setError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <Spinner label="Loading checkout..." />
      </div>
    );
  }
  if (!service) return null;

  if (booking) {
    const paid = booking.payment_status === 'paid';
    return (
      <div className="container checkout-wrap">
        <div className="panel checkout-payment">
          <div className="checkout-icon">
            {paid ? <CheckCircle2 size={30} /> : form.paymentMethod === 'cod' ? <Wallet size={30} /> : <CreditCard size={30} />}
          </div>
          <h1>{paid ? 'Payment successful' : form.paymentMethod === 'cod' ? 'Booking placed' : 'Complete your payment'}</h1>
          <p className="muted">
            Booking #{booking.id} · {service.title} · {dateLabel(booking.date)} · {booking.time_slot}
          </p>

          {error && <div className="alert alert-error">{error}</div>}

          {!paid && form.paymentMethod === 'upi' && booking.payment?.qr_data && (
            <div className="upi-payment">
              <div className="qr-wrap">
                <img src={booking.payment.qr_data} alt="UPI payment QR code" />
              </div>
              <div>
                <strong>Scan or pay ₹{money(booking.payment.amount)}</strong>
                <p>Use any UPI app to pay the amount shown. This demo simulates a successful payment.</p>
                <Badge tone="amber">Payment pending</Badge>
              </div>
            </div>
          )}

          {!paid && form.paymentMethod === 'card' && (
            <form className="form" onSubmit={(event) => { event.preventDefault(); pay(); }}>
              <div className="form-grid">
                <label className="span-two">
                  <span>Card number</span>
                  <input inputMode="numeric" placeholder="1234 5678 9012 3456" value={card.number} onChange={(event) => setCard({ ...card, number: event.target.value })} required />
                </label>
                <label className="span-two">
                  <span>Cardholder name</span>
                  <input placeholder="Name on card" value={card.name} onChange={(event) => setCard({ ...card, name: event.target.value })} required />
                </label>
                <label>
                  <span>Expiry (MM/YY)</span>
                  <input placeholder="09/28" value={card.expiry} onChange={(event) => setCard({ ...card, expiry: event.target.value })} required />
                </label>
                <label>
                  <span>CVC</span>
                  <input inputMode="numeric" placeholder="123" value={card.cvc} onChange={(event) => setCard({ ...card, cvc: event.target.value })} required />
                </label>
              </div>
              <button className="btn btn-primary btn-block btn-lg" disabled={submitting}>
                {submitting ? <><Loader2 className="spin" size={18} /> Processing...</> : `Pay ${money(booking.payment?.amount)}`}
              </button>
            </form>
          )}

          {!paid && form.paymentMethod === 'cod' && (
            <div className="alert alert-info">
              Your booking is placed. You will pay the provider on service completion. The provider can start and complete the job from their portal.
            </div>
          )}

          {paid && (
            <div className="alert alert-success">
              <BadgeCheck size={18} /> Payment of {money(booking.payment?.amount)} received. A confirmation notification has been sent.
            </div>
          )}

          <div className="checkout-summary">
            <div><span>Service</span><strong>{service.title}</strong></div>
            <div><span>Provider</span><strong>{booking.provider?.business_name || 'Assignment pending'}</strong></div>
            <div><span>When</span><strong>{dateLabel(booking.date)} · {booking.time_slot}</strong></div>
            <div><span>Address</span><strong>{booking.address}, {booking.city} - {booking.pincode}</strong></div>
            <div><span>Payment</span><StatusBadge value={booking.payment_status} /></div>
          </div>

          <div className="checkout-actions">
            {!paid && form.paymentMethod === 'upi' && (
              <button className="btn btn-primary btn-lg" onClick={pay} disabled={submitting}>
                {submitting ? <><Loader2 className="spin" size={18} /> Processing...</> : 'Simulate UPI payment'}
              </button>
            )}
            <Link className="btn btn-outline btn-lg" to={`/customer/bookings/${booking.id}`}>View booking</Link>
            <Link className="btn btn-ghost btn-lg" to="/customer/services">Browse more</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container checkout-wrap">
      <div className="checkout-layout">
        <div className="panel">
          <Link to={`/services/${service.id}`} className="back-link"><ArrowLeft size={16} /> Back to service</Link>
          <h1>Book your service</h1>
          <p className="muted">Tell us when and where to get help. You can pay online or choose cash on service.</p>
          {error && <div className="alert alert-error">{error}</div>}
          <form className="form" onSubmit={createBooking}>
            <div className="checkout-service">
              <span className="service-art-icon small"><ServiceIcon name={service.icon} className="w-6 h-6" /></span>
              <div>
                <strong>{service.title}</strong>
                <span className="muted small">{service.category.name} · {durationLabel(service.duration_min)}</span>
              </div>
              <strong>{money(service.price)}</strong>
            </div>
            <div className="form-grid">
              <label>
                <span>Booking date</span>
                <input type="date" min={today} value={form.date} onChange={update('date')} required />
              </label>
              <label>
                <span>Time slot</span>
                <select value={form.timeSlot} onChange={update('timeSlot')}>
                  {timeSlots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
                </select>
              </label>
              <label className="span-two">
                <span>Address</span>
                <input value={form.address} onChange={update('address')} placeholder="Street, area, landmark" required />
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
                <span>Notes for the provider (optional)</span>
                <textarea rows={3} value={form.notes} onChange={update('notes')} placeholder="Access details, gate code, focus areas" />
              </label>
            </div>
            <h3>Payment method</h3>
            <div className="payment-options">
              <button type="button" className={`payment-option ${form.paymentMethod === 'upi' ? 'active' : ''}`} onClick={() => setForm({ ...form, paymentMethod: 'upi' })}>
                <Smartphone size={22} />
                <strong>UPI</strong>
                <span>Pay by QR</span>
              </button>
              <button type="button" className={`payment-option ${form.paymentMethod === 'card' ? 'active' : ''}`} onClick={() => setForm({ ...form, paymentMethod: 'card' })}>
                <CreditCard size={22} />
                <strong>Card</strong>
                <span>Simulate card payment</span>
              </button>
              <button type="button" className={`payment-option ${form.paymentMethod === 'cod' ? 'active' : ''}`} onClick={() => setForm({ ...form, paymentMethod: 'cod' })}>
                <Wallet size={22} />
                <strong>Cash on service</strong>
                <span>Pay after completion</span>
              </button>
            </div>
            <button className="btn btn-primary btn-block btn-lg" disabled={submitting}>
              {submitting ? <><Loader2 className="spin" size={18} /> Creating booking...</> : `Continue · ${money(service.price)}`}
            </button>
          </form>
        </div>

        <aside>
          <div className="panel sticky-panel">
            <h2>Your booking</h2>
            <div className="summary-row"><span>Service</span><strong>{service.title}</strong></div>
            <div className="summary-row"><span>Provider</span><strong>{service.provider?.business_name || 'Assignment pending'}</strong></div>
            <div className="summary-row"><span>Duration</span><span>{durationLabel(service.duration_min)}</span></div>
            <div className="summary-row"><span>Category</span><span>{service.category.name}</span></div>
            <div className="summary-row total"><span>Total</span><strong>{money(service.price)}</strong></div>
            <div className="trust-list">
              <span><ShieldCheck size={16} /> Secure demo payment</span>
              <span><BadgeCheck size={16} /> Verified provider</span>
              <span><Clock size={16} /> Track status in real time</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function CustomerDashboardPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' });
  const [error, setError] = useState('');
  const toast = useToast();
  const { user, updateSession } = useAuth();

  const load = () => {
    setLoading(true);
    api('/bookings/me')
      .then((data) => setBookings(data.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const upcoming = bookings.filter((booking) => ['pending', 'confirmed', 'accepted', 'in_progress'].includes(booking.status));
  const completed = bookings.filter((booking) => booking.status === 'completed');
  const spent = bookings
    .filter((booking) => booking.payment_status === 'paid')
    .reduce((sum, booking) => sum + (booking.payment?.amount || 0), 0);

  const changePassword = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await api('/auth/password', { method: 'PUT', body: password });
      setPassword({ currentPassword: '', newPassword: '' });
      toast('Password updated successfully.');
    } catch (error) {
      setError(error.message);
    }
  };

  return (
    <div>
      <section className="page-hero compact">
        <div className="container">
          <Badge tone="blue">Customer dashboard</Badge>
          <h1>Hi, {user?.name?.split(' ')[0]}</h1>
          <p>Track your bookings, pay pending services and leave reviews after jobs are completed.</p>
          <div className="hero-stat-row">
            <div><span>{upcoming.length}</span><small>Upcoming jobs</small></div>
            <div><span>{completed.length}</span><small>Completed</small></div>
            <div><span>{money(spent)}</span><small>Total spent</small></div>
          </div>
        </div>
      </section>

      <div className="container dashboard-grid">
        <div className="dashboard-main">
          <div className="section-heading row">
            <div><h2>My bookings</h2><p>Latest bookings and quick actions.</p></div>
            <Link className="btn btn-primary" to="/customer/services">Book a service</Link>
          </div>
          {loading ? (
            <div className="center-screen compact"><Spinner label="Loading bookings..." /></div>
          ) : bookings.length === 0 ? (
            <Empty
              title="No bookings yet"
              hint="Browse services and book your first professional."
              action={<Link className="btn btn-primary" to="/customer/services">Find a service</Link>}
            />
          ) : (
            <div className="booking-list">
              {bookings.map((booking) => (
                <div className="booking-card" key={booking.id}>
                  <div className="booking-art">
                    <ServiceIcon name={booking.service.icon} className="w-7 h-7" />
                  </div>
                  <div className="booking-main">
                    <div className="booking-title-row">
                      <div>
                        <h3>{booking.service.title}</h3>
                        <p className="muted small">
                          {booking.provider?.business_name || 'Provider assignment pending'} · {dateLabel(booking.date)} · {booking.time_slot}
                        </p>
                      </div>
                      <StatusBadge value={booking.status} />
                    </div>
                    <div className="booking-meta">
                      <span><MapPin size={14} /> {booking.address}</span>
                      <span>{money(booking.payment?.amount)}</span>
                      <StatusBadge value={booking.payment_status} />
                    </div>
                    {booking.payment_status === 'pending' && !booking.canPay && (
                      <p className="small muted">Payment will be settled by the provider on completion (COD).</p>
                    )}
                  </div>
                  <div className="booking-actions">
                    <Link className="btn btn-outline btn-sm" to={`/customer/bookings/${booking.id}`}>View</Link>
                    {booking.canPay && (
                      <Link className="btn btn-primary btn-sm" to={`/customer/bookings/${booking.id}`}>Pay now</Link>
                    )}
                    {booking.canReview && (
                      <Link className="btn btn-emerald btn-sm" to={`/customer/bookings/${booking.id}`}>Review</Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="dashboard-side">
          <div className="panel">
            <h2>Account</h2>
            <div className="account-card">
              <Avatar name={user?.name} size="lg" />
              <div>
                <strong>{user?.name}</strong>
                <p>{user?.email}</p>
                <span className="muted small">{user?.phone || 'No phone added'}</span>
              </div>
            </div>
            <div className="summary-row"><span>City</span><span>{user?.city || '—'}</span></div>
            <div className="summary-row"><span>Pincode</span><span>{user?.pincode || '—'}</span></div>
          </div>

          <div className="panel">
            <h2>Change password</h2>
            <form className="form" onSubmit={changePassword}>
              {error && <div className="alert alert-error">{error}</div>}
              <label><span>Current password</span><input type="password" value={password.currentPassword} onChange={(event) => setPassword({ ...password, currentPassword: event.target.value })} required /></label>
              <label><span>New password</span><input type="password" minLength={6} value={password.newPassword} onChange={(event) => setPassword({ ...password, newPassword: event.target.value })} required /></label>
              <button className="btn btn-outline btn-block">Update password</button>
            </form>
          </div>

          <div className="panel panel-tint">
            <h2>Need help?</h2>
            <p className="muted small">Check your notifications for booking updates, payment reminders and review prompts.</p>
            <Link className="btn btn-ghost btn-block" to="/customer/services">Browse services</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function BookingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actioning, setActioning] = useState(false);
  const [review, setReview] = useState({ rating: 0, title: '', comment: '' });
  const [card, setCard] = useState({ number: '', name: '', expiry: '', cvc: '' });

  const load = () => {
    setLoading(true);
    api(`/bookings/${id}`)
      .then((data) => setBooking(data.booking))
      .catch((error) => setError(error.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  const pay = async () => {
    setActioning(true);
    setError('');
    try {
      const payload = booking.payment_method === 'card' ? { card } : {};
      const data = await api(`/bookings/${booking.id}/pay`, { method: 'POST', body: payload });
      setBooking(data.booking);
      toast('Payment successful. Your booking is confirmed.');
    } catch (error) {
      setError(error.message);
    } finally {
      setActioning(false);
    }
  };

  const cancel = async () => {
    if (!window.confirm('Cancel this booking? Paid bookings will be refunded.')) return;
    setActioning(true);
    setError('');
    try {
      const data = await api(`/bookings/${booking.id}/cancel`, { method: 'POST' });
      setBooking(data.booking);
      toast('Booking cancelled.');
    } catch (error) {
      setError(error.message);
    } finally {
      setActioning(false);
    }
  };

  const submitReview = async (event) => {
    event.preventDefault();
    if (!review.rating) {
      setError('Please select a star rating.');
      return;
    }
    setActioning(true);
    setError('');
    try {
      await api('/reviews', { method: 'POST', body: { bookingId: booking.id, ...review } });
      toast('Thank you for your review.');
      setReview({ rating: 0, title: '', comment: '' });
      load();
    } catch (error) {
      setError(error.message);
    } finally {
      setActioning(false);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <Spinner label="Loading booking..." />
      </div>
    );
  }
  if (!booking) {
    return (
      <div className="container">
        <Empty title="Booking not found" hint="The booking may not exist or you do not have access." action={<Link className="btn btn-primary" to="/customer">Go to dashboard</Link>} />
      </div>
    );
  }

  const flow = ['pending', 'confirmed', 'accepted', 'in_progress', 'completed'];
  const currentIndex = flow.indexOf(booking.status);
  const payment = booking.payment;

  return (
    <div>
      <div className="container">
        <Link to="/customer" className="back-link"><ArrowLeft size={16} /> Back to dashboard</Link>
        <div className="detail-layout booking-detail-layout">
          <div className="detail-main">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <Badge tone="blue">Booking #{booking.id}</Badge>
                  <h1>{booking.service.title}</h1>
                </div>
                <StatusBadge value={booking.status} />
              </div>
              <div className="booking-detail-grid">
                <div>
                  <span className="muted small">Service</span>
                  <strong>{booking.service.title}</strong>
                  <span className="muted small">{booking.service.category.name} · {durationLabel(booking.service.duration_min)}</span>
                </div>
                <div>
                  <span className="muted small">Provider</span>
                  <strong>{booking.provider?.business_name || 'Assignment pending'}</strong>
                  <span className="muted small">{booking.provider?.city || 'Will be assigned soon'}</span>
                </div>
                <div>
                  <span className="muted small">Date and time</span>
                  <strong>{dateLabel(booking.date)} · {booking.time_slot}</strong>
                </div>
                <div>
                  <span className="muted small">Address</span>
                  <strong>{booking.address}</strong>
                  <span className="muted small">{booking.city} - {booking.pincode}</span>
                </div>
              </div>
              {booking.work_proof && (
                <div className="alert alert-success">
                  <strong>Provider work note</strong>
                  <p>{booking.work_proof}</p>
                </div>
              )}
              {booking.status === 'cancelled' && (
                <div className="alert alert-info">This booking was cancelled. If you paid, a refund has been processed.</div>
              )}
            </section>

            <section className="panel">
              <div className="panel-heading">
                <h2>Payment</h2>
                <StatusBadge value={booking.payment_status} />
              </div>
              <div className="payment-summary">
                <div><span>Amount</span><strong>{money(payment?.amount)}</strong></div>
                <div><span>Method</span><strong>{methodLabel(booking.payment_method)}</strong></div>
                <div><span>Status</span><StatusBadge value={booking.payment_status} /></div>
                {payment?.transaction_id && (
                  <div><span>Transaction</span><strong className="mono">{payment.transaction_id}</strong></div>
                )}
              </div>

              {booking.canPay && !payment?.qr_data && booking.payment_method === 'card' && (
                <form className="form" onSubmit={(event) => { event.preventDefault(); pay(); }}>
                  <div className="form-grid">
                    <label className="span-two"><span>Card number</span><input inputMode="numeric" placeholder="1234 5678 9012 3456" value={card.number} onChange={(event) => setCard({ ...card, number: event.target.value })} required /></label>
                    <label className="span-two"><span>Cardholder name</span><input placeholder="Name on card" value={card.name} onChange={(event) => setCard({ ...card, name: event.target.value })} required /></label>
                    <label><span>Expiry (MM/YY)</span><input placeholder="09/28" value={card.expiry} onChange={(event) => setCard({ ...card, expiry: event.target.value })} required /></label>
                    <label><span>CVC</span><input inputMode="numeric" placeholder="123" value={card.cvc} onChange={(event) => setCard({ ...card, cvc: event.target.value })} required /></label>
                  </div>
                  <button className="btn btn-primary btn-block" disabled={actioning}>{actioning ? 'Processing...' : `Pay ${money(payment?.amount)}`}</button>
                </form>
              )}

              {booking.canPay && payment?.qr_data && booking.payment_method === 'upi' && (
                <div className="upi-payment compact">
                  <div className="qr-wrap"><img src={payment.qr_data} alt="UPI QR code" /></div>
                  <div>
                    <strong>{money(payment.amount)} due</strong>
                    <p>Scan the QR or simulate payment to confirm this booking.</p>
                    <button className="btn btn-primary" onClick={pay} disabled={actioning}>
                      {actioning ? 'Processing...' : 'Simulate UPI payment'}
                    </button>
                  </div>
                </div>
              )}

              {booking.canPay && booking.payment_method === 'cod' && (
                <div className="alert alert-info">Cash on service: the provider will complete the job and collect payment at the end.</div>
              )}

              {!booking.canPay && booking.payment_status !== 'paid' && (
                <p className="muted small">This payment is not available for payment right now. Check the booking status or contact support.</p>
              )}
            </section>

            <section className="panel">
              <div className="panel-heading">
                <h2>Review</h2>
                {booking.review && <Badge tone="emerald">Review submitted</Badge>}
              </div>
              {booking.review ? (
                <div className="review-item">
                  <div className="review-head">
                    <Avatar name="You" />
                    <div><strong>Your review</strong><Stars value={booking.review.rating} /></div>
                    <span className="muted small">{dateLabel(booking.review.created_at)}</span>
                  </div>
                  {booking.review.title && <h4>{booking.review.title}</h4>}
                  {booking.review.comment && <p>{booking.review.comment}</p>}
                </div>
              ) : booking.canReview ? (
                <form className="form" onSubmit={submitReview}>
                  <div className="star-picker">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        className={`star-button ${review.rating === value ? 'selected' : ''}`}
                        onClick={() => setReview({ ...review, rating: value })}
                        aria-label={`${value} stars`}
                      >
                        <Star size={24} fill={review.rating >= value ? 'currentColor' : 'none'} />
                      </button>
                    ))}
                    <span>{review.rating ? `${review.rating} of 5` : 'Tap to rate'}</span>
                  </div>
                  <label><span>Title</span><input value={review.title} onChange={(event) => setReview({ ...review, title: event.target.value })} placeholder="How was the service?" required /></label>
                  <label><span>Comment</span><textarea rows={4} value={review.comment} onChange={(event) => setReview({ ...review, comment: event.target.value })} placeholder="Share details about the work and professionalism" /></label>
                  <button className="btn btn-primary btn-block" disabled={actioning}>{actioning ? 'Submitting...' : 'Submit review'}</button>
                </form>
              ) : (
                <p className="muted small">You can review this booking after it is marked completed.</p>
              )}
            </section>

            {booking.canCancel && (
              <div className="danger-zone">
                <div>
                  <strong>Need to cancel?</strong>
                  <p className="muted small">You can cancel this booking before work starts. Paid bookings are refunded to your payment method.</p>
                </div>
                <button className="btn btn-rose" onClick={cancel} disabled={actioning}>Cancel booking</button>
              </div>
            )}
          </div>

          <aside>
            <div className="panel sticky-panel">
              <h2>Summary</h2>
              <div className="summary-row"><span>Service</span><strong>{booking.service.title}</strong></div>
              <div className="summary-row"><span>Provider</span><strong>{booking.provider?.business_name || 'Pending'}</strong></div>
              <div className="summary-row"><span>Date</span><span>{dateLabel(booking.date)}</span></div>
              <div className="summary-row"><span>Time</span><span>{booking.time_slot}</span></div>
              <div className="summary-row total"><span>Amount</span><strong>{money(payment?.amount)}</strong></div>
              <div className="trust-list">
                <span><ShieldCheck size={16} /> Secure payment demo</span>
                <span><BadgeCheck size={16} /> Verified provider</span>
                <span><Clock size={16} /> Status updates in real time</span>
              </div>
            </div>
            <div className="panel">
              <h2>Not sure what to do next?</h2>
              <p className="muted small">Open your dashboard to see all bookings or browse new services.</p>
              <Link className="btn btn-ghost btn-block" to="/customer">My dashboard</Link>
              <Link className="btn btn-outline btn-block" to="/customer/services">Browse services</Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function methodLabel(method) {
  return { upi: 'UPI', card: 'Card', cod: 'Cash on service' }[method] || statusLabel(method);
}