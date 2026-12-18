import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Banknote,
  Calendar,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Users,
  Wallet
} from 'lucide-react';
import { api, dateLabel, money, statusLabel } from '../lib/api';
import {
  Avatar,
  Badge,
  Empty,
  PageHeader,
  Spinner,
  StatusBadge,
  useToast
} from '../components/ui';

const blankSummary = {
  customers: 0,
  providersTotal: 0,
  providersApproved: 0,
  providersPending: 0,
  blockedUsers: 0,
  bookings: 0,
  revenue: 0,
  companyEarnings: 0,
  pendingProviders: 0,
  pendingServices: 0,
  pendingWithdrawals: 0
};

export function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const load = () => {
    setLoading(true);
    api('/admin/stats')
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="container">
        <Spinner label="Loading admin dashboard..." />
      </div>
    );
  }
  if (!stats) return null;

  const overview = stats.overview;
  const series = stats.revenueSeries || [];
  const max = Math.max(...series.map((day) => Number(day.total)), 1);
  const pendingTotal = overview.pendingProviders + overview.pendingServices + overview.pendingWithdrawals;

  return (
    <div>
      <div className="container">
        <PageHeader
          title="Admin dashboard"
          subtitle="Monitor marketplace activity, approvals and platform earnings."
          actions={
            <button className="btn btn-outline" onClick={load}>
              <RefreshCw size={17} /> Refresh
            </button>
          }
        />

        <div className="stat-grid">
          <div className="stat-card"><span>Customers</span><strong>{overview.customers}</strong><small>Registered users</small></div>
          <div className="stat-card"><span>Providers</span><strong>{overview.providersApproved}</strong><small>of {overview.providersTotal} total</small></div>
          <div className="stat-card"><span>Bookings</span><strong>{overview.bookings}</strong><small>{stats.bookingsByStatus?.completed || 0} completed</small></div>
          <div className="stat-card"><span>GMV</span><strong>{money(overview.revenue)}</strong><small>Paid payments</small></div>
          <div className="stat-card"><span>Company earnings</span><strong>{money(overview.companyEarnings)}</strong><small>Withdrawal commission</small></div>
          <div className="stat-card warn"><span>Pending actions</span><strong>{pendingTotal}</strong><small>{overview.pendingProviders} providers · {overview.pendingServices} services · {overview.pendingWithdrawals} withdrawals</small></div>
        </div>

        <div className="admin-dashboard-grid">
          <div className="panel">
            <div className="panel-heading"><h2>Revenue · last 7 days</h2><Badge tone="emerald">{money(stats.monthly?.currentMonth || 0)} this month</Badge></div>
            <div className="revenue-chart">
              {series.length === 0 && <p className="muted">No paid payments in the last 7 days.</p>}
              {series.map((day) => (
                <div className="chart-col" key={day.day}>
                  <div className="chart-value">{money(day.total)}</div>
                  <div className="chart-track">
                    <div className="chart-bar" style={{ height: `${Math.max(4, (Number(day.total) / max) * 100)}%` }} />
                  </div>
                  <span className="chart-label">{new Date(day.day).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                </div>
              ))}
            </div>
            <div className="monthly-growth">
              <div><span>This month</span><strong>{money(stats.monthly?.currentMonth || 0)}</strong></div>
              <div><span>Previous month</span><strong>{money(stats.monthly?.previousMonth || 0)}</strong></div>
              <div><span>Growth</span><Badge tone={stats.monthly?.growth >= 0 ? 'emerald' : 'rose'}>{stats.monthly?.growth || 0}%</Badge></div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-heading"><h2>Needs attention</h2><Badge tone="amber">{pendingTotal} pending</Badge></div>
            <div className="pending-list">
              <Link to="/admin/providers?status=pending">
                <span><BadgeCheck size={18} /> Provider approvals</span>
                <strong>{overview.pendingProviders}</strong>
              </Link>
              <Link to="/admin/services?status=pending">
                <span><ShieldCheck size={18} /> Service approvals</span>
                <strong>{overview.pendingServices}</strong>
              </Link>
              <Link to="/admin/withdrawals?status=pending">
                <span><Wallet size={18} /> Withdrawal approvals</span>
                <strong>{overview.pendingWithdrawals}</strong>
              </Link>
            </div>
            <div className="summary-row"><span>Blocked users</span><span>{overview.blockedUsers}</span></div>
            <div className="summary-row"><span>Pending providers</span><span>{overview.providersPending}</span></div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading"><h2>Recent bookings</h2><Link className="link-button" to="/admin/bookings">View all</Link></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Booking</th><th>Customer</th><th>Service</th><th>Provider</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>
                {stats.recentBookings.map((booking) => (
                  <tr key={booking.id}>
                    <td><strong>#{booking.id}</strong><span className="muted small">{booking.booking_date} · {booking.time_slot}</span></td>
                    <td>{booking.customer_name}</td>
                    <td>{booking.service_title}</td>
                    <td>{booking.provider_name || 'Unassigned'}</td>
                    <td>{money(booking.payment_amount)}</td>
                    <td><StatusBadge value={booking.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [blocked, setBlocked] = useState('');
  const toast = useToast();

  const load = () => {
    setLoading(true);
    api(`/admin/users?search=${encodeURIComponent(search)}&role=${encodeURIComponent(role)}&blocked=${encodeURIComponent(blocked)}`)
      .then((data) => setUsers(data.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [search, role, blocked]);

  const toggleBlock = async (user) => {
    try {
      await api(`/admin/users/${user.id}/block`, { method: 'PUT', body: { blocked: !user.is_blocked } });
      toast(user.is_blocked ? 'Account unblocked' : 'Account blocked');
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  return (
    <div>
      <div className="container">
        <PageHeader title="User management" subtitle="Review registered customers and providers, and block accounts when needed." />
        <div className="filter-bar">
          <div className="search-bar">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" />
          </div>
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="">All roles</option>
            <option value="customer">Customer</option>
            <option value="provider">Provider</option>
          </select>
          <select value={blocked} onChange={(event) => setBlocked(event.target.value)}>
            <option value="">Any status</option>
            <option value="0">Active</option>
            <option value="1">Blocked</option>
          </select>
          <button className="btn btn-outline" onClick={load}><RefreshCw size={16} /> Refresh</button>
        </div>
        {loading ? <Spinner label="Loading users..." /> : (
          <div className="panel">
            {users.length === 0 ? <Empty title="No users found" hint="Try a different filter." /> : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>User</th><th>Role</th><th>Provider</th><th>Bookings</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    {users.map((item) => (
                      <tr key={item.id}>
                        <td><div><strong>{item.name}</strong><span className="muted small">{item.email}</span><div className="muted small">{item.phone || 'No phone'}</div></div></td>
                        <td><Badge tone={item.role === 'provider' ? 'cyan' : 'violet'}>{statusLabel(item.role)}</Badge></td>
                        <td>{item.provider ? `${item.provider.business_name} · ${item.provider.category || '—'}` : '—'}</td>
                        <td>{item.bookings}</td>
                        <td>{item.is_blocked ? <Badge tone="rose">Blocked</Badge> : <Badge tone="emerald">Active</Badge>}</td>
                        <td>
                          <button className={`btn btn-sm ${item.is_blocked ? 'btn-emerald' : 'btn-rose'}`} onClick={() => toggleBlock(item)}>
                            {item.is_blocked ? 'Unblock' : 'Block'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminProvidersPage() {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const toast = useToast();

  const load = () => {
    setLoading(true);
    api(`/admin/providers?status=${encodeURIComponent(status)}`)
      .then((data) => setProviders(data.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [status]);

  const approve = async (provider, action) => {
    if (action === 'reject' && !window.confirm(`Reject the provider request for ${provider.business_name}?`)) return;
    try {
      await api(`/admin/providers/${provider.id}/approve`, { method: 'PUT', body: { action } });
      toast(action === 'approve' ? 'Provider approved' : 'Provider request rejected');
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  const kycAction = async (provider, type, action) => {
    try {
      await api(`/admin/providers/${provider.id}/kyc/${type}`, { method: 'PUT', body: { action } });
      toast(`${type.toUpperCase()} ${action === 'verify' ? 'verified' : 'rejected'}`);
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  const block = async (provider) => {
    const next = !provider.user.is_blocked;
    if (next && !window.confirm(`Block ${provider.user.name}? They will not be able to log in.`)) return;
    try {
      await api(`/admin/providers/${provider.id}/block`, { method: 'PUT', body: { blocked: next } });
      toast(next ? 'Provider blocked' : 'Provider unblocked');
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  return (
    <div>
      <div className="container">
        <PageHeader title="Provider management" subtitle="Approve providers, verify KYC documents and manage access." />
        <div className="filter-bar">
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All providers</option>
            <option value="pending">Pending approval</option>
            <option value="approved">Approved</option>
            <option value="blocked">Blocked</option>
          </select>
          <button className="btn btn-outline" onClick={load}><RefreshCw size={16} /> Refresh</button>
        </div>
        {loading ? <Spinner label="Loading providers..." /> : (
          <div className="table-wrap panel">
            <table className="table">
              <thead><tr><th>Provider</th><th>Category</th><th>KYC</th><th>Jobs / rating</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {providers.map((provider) => (
                  <tr key={provider.id}>
                    <td>
                      <div><strong>{provider.business_name}</strong><div className="muted small">{provider.user.name} · {provider.user.email}</div></div>
                      {provider.user.is_blocked && <Badge tone="rose">Account blocked</Badge>}
                    </td>
                    <td>{provider.category?.name || '—'}<div className="muted small">{provider.experience} years · {provider.city}</div></td>
                    <td>
                      <div className="kyc-mini">
                        <button className={`kyc-chip ${provider.kyc.bank.verified ? 'ok' : ''}`} onClick={() => kycAction(provider, 'bank', provider.kyc.bank.verified ? 'reject' : 'verify')}>
                          <Banknote size={14} /> Bank {provider.kyc.bank.verified ? '✓' : '·'}
                        </button>
                        <button className={`kyc-chip ${provider.kyc.pan.verified ? 'ok' : ''}`} onClick={() => kycAction(provider, 'pan', provider.kyc.pan.verified ? 'reject' : 'verify')}>
                          <ShieldCheck size={14} /> PAN {provider.kyc.pan.verified ? '✓' : '·'}
                        </button>
                        <button className={`kyc-chip ${provider.kyc.upi.verified ? 'ok' : ''}`} onClick={() => kycAction(provider, 'upi', provider.kyc.upi.verified ? 'reject' : 'verify')}>
                          <SmartphoneIcon /> UPI {provider.kyc.upi.verified ? '✓' : '·'}
                        </button>
                      </div>
                    </td>
                    <td>{provider.stats.total_jobs} jobs<div className="muted small">{provider.stats.completed_jobs} completed · {provider.stats.rating || 'New'} rating</div></td>
                    <td>
                      {provider.is_approved ? <Badge tone="emerald">Approved</Badge> : <Badge tone="amber">Pending</Badge>}
                      <div className="muted small">{provider.verification_status}</div>
                    </td>
                    <td>
                      <div className="action-stack">
                        {!provider.is_approved && (
                          <button className="btn btn-emerald btn-sm" onClick={() => approve(provider, 'approve')}>Approve</button>
                        )}
                        {provider.is_approved && (
                          <button className="btn btn-ghost btn-sm" onClick={() => approve(provider, 'reject')}>Reject</button>
                        )}
                        <button className={`btn btn-sm ${provider.user.is_blocked ? 'btn-emerald' : 'btn-rose'}`} onClick={() => block(provider)}>
                          {provider.user.is_blocked ? 'Unblock' : 'Block'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {providers.length === 0 && <Empty title="No providers found" hint="Try another filter." />}
          </div>
        )}
      </div>
    </div>
  );
}

function SmartphoneIcon() {
  return <Smartphone size={14} />;
}

export function AdminServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const toast = useToast();

  const load = () => {
    setLoading(true);
    api(`/admin/services?status=${encodeURIComponent(status)}`)
      .then((data) => setServices(data.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [status]);

  const approve = async (service, action) => {
    if (action === 'reject') {
      const reason = window.prompt('Rejection reason (optional):');
      if (reason === null) return;
      try {
        await api(`/admin/services/${service.id}/approve`, { method: 'PUT', body: { action, reason } });
        toast('Service rejected');
        load();
      } catch (error) { toast(error.message, 'error'); }
      return;
    }
    try {
      await api(`/admin/services/${service.id}/approve`, { method: 'PUT', body: { action: 'approve' } });
      toast('Service approved');
      load();
    } catch (error) { toast(error.message, 'error'); }
  };

  const remove = async (service) => {
    if (!window.confirm(`Delete "${service.title}"?`)) return;
    try {
      await api(`/admin/services/${service.id}`, { method: 'DELETE' });
      toast('Service deleted');
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  return (
    <div>
      <div className="container">
        <PageHeader title="Service management" subtitle="Review provider-submitted services, approve listings and remove stale ones." />
        <div className="filter-bar">
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All services</option>
            <option value="pending">Pending approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <button className="btn btn-outline" onClick={load}><RefreshCw size={16} /> Refresh</button>
        </div>
        {loading ? <Spinner label="Loading services..." /> : (
          <div className="table-wrap panel">
            <table className="table">
              <thead><tr><th>Service</th><th>Category / provider</th><th>Price</th><th>Bookings</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service.id}>
                    <td>
                      <div><strong>{service.title}</strong><div className="muted small">#{service.id} · {service.duration_min} min</div></div>
                      {service.rejection_reason && <div className="muted small">Reason: {service.rejection_reason}</div>}
                    </td>
                    <td>{service.category.name}<div className="muted small">{service.provider?.business_name || 'Platform listing'}</div></td>
                    <td>{money(service.price)}</td>
                    <td>{service.booking_count}</td>
                    <td><StatusBadge value={service.approval_status} /></td>
                    <td>
                      <div className="action-stack">
                        {service.approval_status !== 'approved' && (
                          <button className="btn btn-emerald btn-sm" onClick={() => approve(service, 'approve')}>Approve</button>
                        )}
                        {service.approval_status !== 'rejected' && (
                          <button className="btn btn-ghost btn-sm" onClick={() => approve(service, 'reject')}>Reject</button>
                        )}
                        <button className="btn btn-rose btn-sm" onClick={() => remove(service)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {services.length === 0 && <Empty title="No services found" hint="Try another filter." />}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [assignments, setAssignments] = useState({});
  const toast = useToast();

  const load = () => {
    setLoading(true);
    Promise.all([
      api(`/admin/bookings${status ? `?status=${encodeURIComponent(status)}` : ''}`),
      api('/admin/providers?status=approved')
    ])
      .then(([bookingData, providerData]) => {
        setBookings(bookingData.items);
        setProviders(providerData.items);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [status]);

  const updateStatus = async (booking, nextStatus) => {
    if (['completed', 'cancelled'].includes(nextStatus) && !window.confirm(`Update booking #${booking.id} to ${statusLabel(nextStatus)}?`)) return;
    try {
      await api(`/admin/bookings/${booking.id}/status`, { method: 'PUT', body: { status: nextStatus } });
      toast('Booking updated');
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  const assign = async (booking) => {
    const providerId = Number(assignments[booking.id]);
    if (!providerId) return;
    try {
      await api(`/admin/bookings/${booking.id}/assign`, { method: 'PUT', body: { providerId } });
      toast('Provider assigned');
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  return (
    <div>
      <div className="container">
        <PageHeader title="Booking management" subtitle="Track bookings, assign providers and update status where needed." />
        <div className="filter-bar">
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {['pending', 'confirmed', 'accepted', 'in_progress', 'completed', 'cancelled'].map((item) => (
              <option key={item} value={item}>{statusLabel(item)}</option>
            ))}
          </select>
          <button className="btn btn-outline" onClick={load}><RefreshCw size={16} /> Refresh</button>
        </div>
        {loading ? <Spinner label="Loading bookings..." /> : (
          <div className="table-wrap panel">
            <table className="table">
              <thead><tr><th>Booking</th><th>Customer</th><th>Service</th><th>Provider</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td><strong>#{booking.id}</strong><div className="muted small">{dateLabel(booking.date)} · {booking.time_slot}</div></td>
                    <td>{booking.customer?.name || '—'}<div className="muted small">{booking.customer?.phone}</div></td>
                    <td>{booking.service?.title}<div className="muted small">{booking.service?.category?.name}</div></td>
                    <td>
                      {booking.provider ? booking.provider.business_name : (
                        <div className="assign-row">
                          <select
                            value={assignments[booking.id] || ''}
                            onChange={(event) => setAssignments({ ...assignments, [booking.id]: event.target.value })}
                          >
                            <option value="">Assign provider</option>
                            {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.business_name}</option>)}
                          </select>
                          <button className="btn btn-sm btn-outline" onClick={() => assign(booking)}>Assign</button>
                        </div>
                      )}
                    </td>
                    <td>{money(booking.payment?.amount)}<div className="muted small">{booking.payment_method.toUpperCase()} · {statusLabel(booking.payment_status)}</div></td>
                    <td><StatusBadge value={booking.status} /></td>
                    <td>
                      <div className="action-stack">
                        <select
                          className="mini-select"
                          value={booking.status}
                          onChange={(event) => updateStatus(booking, event.target.value)}
                        >
                          {['pending', 'confirmed', 'accepted', 'in_progress', 'completed', 'cancelled'].map((item) => (
                            <option key={item} value={item}>{statusLabel(item)}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {bookings.length === 0 && <Empty title="No bookings found" hint="Try another status filter." />}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const toast = useToast();

  const load = () => {
    setLoading(true);
    api(`/admin/payments${status ? `?status=${encodeURIComponent(status)}` : ''}`)
      .then((data) => setPayments(data.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [status]);

  const action = async (payment, actionType) => {
    try {
      await api(`/admin/payments/${payment.id}/${actionType}`, { method: 'PUT' });
      toast(actionType === 'verify' ? 'Payment verified' : 'Payment rejected');
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  return (
    <div>
      <div className="container">
        <PageHeader title="Payment management" subtitle="Verify or reject pending payments and monitor payment status." />
        <div className="filter-bar">
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All payments</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
          <button className="btn btn-outline" onClick={load}><RefreshCw size={16} /> Refresh</button>
        </div>
        {loading ? <Spinner label="Loading payments..." /> : (
          <div className="table-wrap panel">
            <table className="table">
              <thead><tr><th>Payment</th><th>Booking</th><th>Customer</th><th>Amount</th><th>Method</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td><strong>#{payment.id}</strong><div className="muted small">{new Date(payment.created_at).toLocaleString()}</div></td>
                    <td>#{payment.booking_id}<div className="muted small">{payment.service?.title}</div></td>
                    <td>{payment.customer?.name}</td>
                    <td><strong>{money(payment.amount)}</strong></td>
                    <td>{statusLabel(payment.method)}</td>
                    <td><StatusBadge value={payment.status} /></td>
                    <td>
                      {payment.status === 'pending' && (
                        <div className="action-stack">
                          <button className="btn btn-emerald btn-sm" onClick={() => action(payment, 'verify')}>Verify</button>
                          <button className="btn btn-rose btn-sm" onClick={() => action(payment, 'reject')}>Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {payments.length === 0 && <Empty title="No payments found" hint="Try another filter." />}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminWithdrawalsPage() {
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const toast = useToast();

  const load = () => {
    setLoading(true);
    api(`/admin/withdrawals${status ? `?status=${encodeURIComponent(status)}` : ''}`)
      .then((data) => setWithdrawals(data.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [status]);

  const approve = async (withdrawal) => {
    try {
      await api(`/admin/withdrawals/${withdrawal.id}/approve`, { method: 'PUT', body: {} });
      toast('Withdrawal approved and commission recorded');
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  const reject = async (withdrawal) => {
    const reason = window.prompt('Rejection reason (optional):');
    if (reason === null) return;
    try {
      await api(`/admin/withdrawals/${withdrawal.id}/reject`, { method: 'PUT', body: { reason: reason || 'Rejected by admin' } });
      toast('Withdrawal rejected and funds returned');
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  return (
    <div>
      <div className="container">
        <PageHeader title="Withdrawal management" subtitle="Review provider withdrawal requests. Approval records 30% commission; rejection returns the full request to the wallet." />
        <div className="filter-bar">
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All withdrawals</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <button className="btn btn-outline" onClick={load}><RefreshCw size={16} /> Refresh</button>
        </div>
        {loading ? <Spinner label="Loading withdrawals..." /> : (
          <div className="table-wrap panel">
            <table className="table">
              <thead><tr><th>Request</th><th>Provider</th><th>Requested</th><th>Commission</th><th>Net</th><th>Payout details</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {withdrawals.map((withdrawal) => (
                  <tr key={withdrawal.id}>
                    <td><strong>#{withdrawal.id}</strong><div className="muted small">{dateLabel(withdrawal.created_at)}</div></td>
                    <td>{withdrawal.provider?.name || withdrawal.provider_name}<div className="muted small">{withdrawal.provider?.business_name}</div></td>
                    <td><strong>{money(withdrawal.amount)}</strong></td>
                    <td className="muted">{money(withdrawal.commission)}</td>
                    <td className="profit">{money(withdrawal.net_amount)}</td>
                    <td><div className="muted small">{withdrawal.bank_name} · {withdrawal.bank_ifsc}<br />{withdrawal.upi_id}</div></td>
                    <td><StatusBadge value={withdrawal.status} /></td>
                    <td>
                      {withdrawal.status === 'pending' && (
                        <div className="action-stack">
                          <button className="btn btn-emerald btn-sm" onClick={() => approve(withdrawal)}>Approve</button>
                          <button className="btn btn-rose btn-sm" onClick={() => reject(withdrawal)}>Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {withdrawals.length === 0 && <Empty title="No withdrawals found" hint="Try another filter." />}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminEarningsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api('/admin/earnings')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="container">
        <Spinner label="Loading earnings..." />
      </div>
    );
  }
  if (!data) return null;

  return (
    <div>
      <div className="container">
        <PageHeader
          title="Company earnings"
          subtitle="Commission recorded from approved provider withdrawals."
          actions={<button className="btn btn-outline" onClick={load}><RefreshCw size={16} /> Refresh</button>}
        />
        <div className="stat-grid three">
          <div className="stat-card"><span>Total commission</span><strong>{money(data.summary.total)}</strong><small>Across all withdrawals</small></div>
          <div className="stat-card"><span>This month</span><strong>{money(data.summary.thisMonth)}</strong><small>Current calendar month</small></div>
          <div className="stat-card"><span>Recorded entries</span><strong>{data.summary.count}</strong><small>Approved withdrawals</small></div>
        </div>
        <div className="panel">
          <div className="panel-heading"><h2>Commission ledger</h2><Badge tone="violet">30% commission</Badge></div>
          {data.items.length === 0 ? (
            <Empty title="No earnings yet" hint="Approved provider withdrawals create company earnings records." icon={Wallet} />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Earning</th><th>Provider</th><th>Withdrawal</th><th>Commission</th><th>Type</th><th>Date</th></tr></thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td><strong>#{item.id}</strong></td>
                      <td>{item.provider?.name}<div className="muted small">{item.provider?.business_name}</div></td>
                      <td>Withdrawal #{item.withdrawal_id}<div className="muted small">Net {money(item.net_amount)}</div></td>
                      <td className="profit">{money(item.amount)}</td>
                      <td><Badge tone="violet">{item.commission_pct}%</Badge></td>
                      <td>{dateLabel(item.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}