import {
  Armchair,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  Banknote,
  BadgeCheck,
  Briefcase,
  Bug,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Droplets,
  Eye,
  EyeOff,
  Flower2,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  X,
  Zap
} from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, durationLabel, initials, money, statusLabel, toneFor } from '../lib/api';

const ICONS = {
  sparkles: Sparkles,
  zap: Zap,
  droplets: Droplets,
  cleaning: Sparkles,
  wrench: Wrench,
  bug: Bug,
  flower2: Flower2,
  armchair: Armchair,
  home: Home
};

export function ServiceIcon({ name, className = 'w-5 h-5' }) {
  const Icon = ICONS[name] || Sparkles;
  return <Icon className={className} />;
}

export function Logo({ compact = false }) {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark">
        <Sparkles className="w-5 h-5" />
      </span>
      <span className="logo-text">
        <strong>Fixora</strong>
        {!compact && <small>home services</small>}
      </span>
    </Link>
  );
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function StatusBadge({ value }) {
  return <Badge tone={toneFor(value)}>{statusLabel(value)}</Badge>;
}

export function Stars({ value = 0, count }) {
  const rounded = Math.round(Number(value || 0));
  return (
    <span className="stars">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} className={`star ${star <= rounded ? 'filled' : ''}`} size={14} fill={star <= rounded ? 'currentColor' : 'none'} />
      ))}
      {count != null && <span className="muted small">({count})</span>}
    </span>
  );
}

export function Avatar({ name = '', size = 'md' }) {
  const hash = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return <span className={`avatar avatar-${size} avatar-tone-${hash % 6}`}>{initials(name)}</span>;
}

export function Spinner({ label = 'Loading...' }) {
  return (
    <div className="center-screen">
      <div className="spinner" />
      <p className="muted">{label}</p>
    </div>
  );
}

export function Empty({ icon: Icon = Search, title, hint, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon size={26} />
      </span>
      <h3>{title}</h3>
      {hint && <p>{hint}</p>}
      {action}
    </div>
  );
}

export function ServiceCard({ service }) {
  return (
    <Link to={`/services/${service.id}`} className="service-card">
      <div
        className="service-art"
        style={{
          background: `linear-gradient(135deg, ${service.category?.color || '#e0e7ff'}33, #ffffff 82%)`
        }}
      >
        <span className="service-art-icon">
          <ServiceIcon name={service.icon} className="w-9 h-9" />
        </span>
        {service.featured && <Badge tone="violet">Featured</Badge>}
      </div>
      <div className="service-body">
        <div className="service-meta">
          <Badge tone="neutral">{service.category?.name || 'Service'}</Badge>
          <Stars value={service.rating} count={service.review_count} />
        </div>
        <h3>{service.title}</h3>
        <div className="service-provider">
          <Avatar name={service.provider?.business_name || service.provider?.name || 'Fixora expert'} />
          <span>{service.provider?.business_name || service.provider?.name || 'Fixora expert'}</span>
        </div>
        <div className="service-footer">
          <strong>{money(service.price)}</strong>
          <span>{durationLabel(service.duration_min)}</span>
        </div>
      </div>
    </Link>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const toast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((current) => [...current, { id, message, type }]);
    setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-stack">
        {toasts.map((item) => (
          <div key={item.id} className={`toast toast-${item.type}`}>
            {item.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
            <span>{item.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

export function Notifications() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    if (!user) return;
    api('/notifications/me')
      .then((data) => {
        setItems(data.items);
        setUnread(data.unread);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [open, load]);

  if (!user) return null;

  return (
    <div className="notifications">
      <button className="icon-btn bell-button" onClick={() => setOpen((value) => !value)} aria-label="Notifications">
        <Bell size={19} />
        {unread > 0 && <span>{unread}</span>}
      </button>
      {open && (
        <div className="notifications-panel">
          <div className="notifications-header">
            <strong>Notifications</strong>
            <button
              className="link-button"
              onClick={() => api('/notifications/read-all', { method: 'PUT' }).then(load)}
            >
              Mark all read
            </button>
          </div>
          <div className="notifications-list">
            {items.length === 0 && <p className="muted empty-notice">No notifications yet.</p>}
            {items.map((item) => (
              <div
                key={item.id}
                className={`notification-item ${item.is_read ? '' : 'unread'}`}
                onClick={() => api(`/notifications/${item.id}/read`, { method: 'PUT' }).then(load)}
              >
                <span className="notification-dot" />
                <div className="notification-content">
                  <strong>{item.title}</strong>
                  {item.message && <p>{item.message}</p>}
                  <span>{new Date(item.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <button
                  className="icon-btn tiny"
                  aria-label="Delete notification"
                  onClick={(event) => {
                    event.stopPropagation();
                    api(`/notifications/${item.id}`, { method: 'DELETE' }).then(load);
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
          <button className="btn btn-ghost btn-block" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      )}
    </div>
  );
}

const NAV = {
  customer: [
    { to: '/customer', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/customer/services', label: 'Browse services', icon: Search },
    { to: '/customer/bookings', label: 'My bookings', icon: Calendar }
  ],
  provider: [
    { to: '/provider', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/provider/jobs', label: 'My jobs', icon: Briefcase },
    { to: '/provider/kyc', label: 'KYC & documents', icon: ShieldCheck },
    { to: '/provider/wallet', label: 'Wallet & earnings', icon: Wallet },
    { to: '/provider/services', label: 'My services', icon: Plus }
  ],
  admin: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/providers', label: 'Providers', icon: BadgeCheck },
    { to: '/admin/services', label: 'Services', icon: Sparkles },
    { to: '/admin/bookings', label: 'Bookings', icon: Calendar },
    { to: '/admin/payments', label: 'Payments', icon: CreditCard },
    { to: '/admin/withdrawals', label: 'Withdrawals', icon: Wallet },
    { to: '/admin/earnings', label: 'Company earnings', icon: BarChart3 }
  ]
};

export function Shell({ role, title, children }) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const items = NAV[role] || [];

  return (
    <div className="shell">
      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <Logo />
        <div className="sidebar-role">
          <Badge tone={role === 'admin' ? 'violet' : role === 'provider' ? 'cyan' : 'blue'}>
            {role === 'admin' ? 'Admin portal' : role === 'provider' ? 'Provider portal' : 'Customer portal'}
          </Badge>
        </div>
        <nav className="sidebar-nav">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-demo">
            <ShieldCheck size={18} />
            <div>
              <strong>Demo workspace</strong>
              <p>Seeded accounts are ready to explore.</p>
            </div>
          </div>
          <button className="sidebar-logout" onClick={logout}>
            <LogOut size={17} /> Log out
          </button>
        </div>
      </aside>
      <div className="shell-main">
        <header className="topbar">
          <button className="icon-btn menu-button" onClick={() => setSidebarOpen((value) => !value)} aria-label="Toggle navigation">
            <Menu size={20} />
          </button>
          <div className="topbar-heading">
            <strong>{title}</strong>
            <span>
              {user?.name} <ChevronRight size={13} /> {role}
            </span>
          </div>
          <div className="topbar-right">
            <Notifications />
            <div className="user-chip">
              <Avatar name={user?.name} />
              <span>{user?.name}</span>
            </div>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}

export function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="center-screen">
        <Spinner />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (role && user.role !== role) {
    const destination = user.role === 'admin' ? '/admin' : `/${user.role}`;
    return <Navigate to={destination} replace />;
  }
  return children;
}