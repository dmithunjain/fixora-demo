const API = '/api';

export async function api(path, { method = 'GET', body, token } = {}) {
  const authToken = token || localStorage.getItem('fixora_token');
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'Request failed');
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export const dateLabel = (value) => {
  if (!value) return '—';
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const durationLabel = (minutes) => {
  const total = Number(minutes || 0);
  if (!total) return '—';
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours && mins) return `${hours}h ${mins}m`;
  if (hours) return `${hours}h`;
  return `${mins}m`;
};

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'F';

const statusTones = {
  pending: 'amber',
  confirmed: 'blue',
  accepted: 'violet',
  in_progress: 'cyan',
  completed: 'emerald',
  cancelled: 'rose',
  paid: 'emerald',
  failed: 'rose',
  refunded: 'neutral',
  approved: 'emerald',
  rejected: 'rose',
  verified: 'emerald',
  available: 'emerald',
  active: 'blue',
  blocked: 'rose',
  customer: 'violet',
  provider: 'cyan',
  admin: 'violet',
  upi: 'blue',
  card: 'violet',
  cod: 'amber',
  general: 'neutral',
  booking: 'blue',
  payment: 'amber',
  review: 'violet',
  wallet: 'emerald',
  kyc: 'cyan',
  service: 'violet',
  provider: 'cyan',
  account: 'rose',
  withdrawal_commission: 'violet'
};

export const toneFor = (status) => statusTones[String(status || '').toLowerCase()] || 'neutral';

export const statusLabel = (status) =>
  String(status || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

export const methodLabel = (method) => ({ upi: 'UPI', card: 'Card', cod: 'Cash on service' }[method] || statusLabel(method));