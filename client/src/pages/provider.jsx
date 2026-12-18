import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Banknote,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  Wallet
} from 'lucide-react';
import { api, dateLabel, durationLabel, money, statusLabel } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  Avatar,
  Badge,
  Empty,
  Modal,
  PageHeader,
  Spinner,
  Stars,
  StatusBadge,
  useToast
} from '../components/ui';

export function ProviderDashboardPage() {
  const { user, updateSession } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [walletData, setWalletData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    Promise.all([api('/providers/me'), api('/providers/me/jobs'), api('/wallet/me')])
      .then(([profileData, jobsData, wallet]) => {
        setProfile(profileData);
        setJobs(jobsData.items);
        setWalletData(wallet);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="container">
        <Spinner label="Loading provider dashboard..." />
      </div>
    );
  }
  if (!profile) return null;

  const provider = profile.provider;
  const pendingApproval = !provider.is_approved;
  const upcomingJobs = jobs.filter((job) => ['pending', 'confirmed', 'accepted', 'in_progress'].includes(job.status));
  const completedJobs = jobs.filter((job) => job.status === 'completed');
  const kycVerified = provider.kyc.bank.verified && provider.kyc.pan.verified && provider.kyc.upi.verified;

  return (
    <div>
      <section className="page-hero compact">
        <div className="container">
          <Badge tone={pendingApproval ? 'amber' : 'emerald'}>
            {pendingApproval ? 'Profile pending approval' : 'Provider dashboard'}
          </Badge>
          <h1>{pendingApproval ? 'Finish your provider setup' : `Welcome, ${provider.business_name}`}</h1>
          <p>
            {pendingApproval
              ? 'Complete your KYC and wait for admin approval. You can still update your profile and service listings.'
              : 'Review jobs, keep KYC documents current, and manage withdrawals from your wallet.'}
          </p>
          <div className="hero-stat-row">
            <div><span>{profile.stats.active_jobs}</span><small>Active jobs</small></div>
            <div><span>{profile.stats.completed_jobs}</span><small>Completed</small></div>
            <div><span>{money(profile.wallet.total_earnings)}</span><small>Lifetime earnings</small></div>
            <div><span>{profile.stats.rating || 'New'}</span><small>{profile.stats.review_count} reviews</small></div>
          </div>
        </div>
      </section>

      {pendingApproval && (
        <div className="container">
          <div className="alert alert-warning">
            <div>
              <strong>Your provider profile is awaiting admin approval.</strong>
              <p>You can submit KYC details now. Once approved, you will be able to accept jobs and request withdrawals.</p>
            </div>
            <Link className="btn btn-warning btn-sm" to="/provider/kyc">Complete KYC</Link>
          </div>
        </div>
      )}

      <div className="container dashboard-grid provider-dashboard-grid">
        <div className="dashboard-main">
          <div className="section-heading row">
            <div><h2>Recent jobs</h2><p>Jobs assigned to your profile.</p></div>
            <Link className="btn btn-primary" to="/provider/jobs">Manage jobs</Link>
          </div>
          {upcomingJobs.length === 0 ? (
            <Empty
              title="No active jobs"
              hint="New booking requests will appear here after you are approved."
              action={<Badge tone="neutral">Awaiting bookings</Badge>}
            />
          ) : (
            <div className="booking-list">
              {upcomingJobs.slice(0, 4).map((job) => (
                <div className="booking-card" key={job.id}>
                  <div className="booking-art"><Calendar size={28} /></div>
                  <div className="booking-main">
                    <h3>{job.service.title}</h3>
                    <p className="muted small">
                      {job.customer.name} · {dateLabel(job.date)} · {job.time_slot}
                    </p>
                    <div className="booking-meta">
                      <span><MapPinSmall /> {job.address}</span>
                      <StatusBadge value={job.status} />
                      <StatusBadge value={job.payment_status} />
                    </div>
                  </div>
                  <div className="booking-actions">
                    <Link className="btn btn-primary btn-sm" to="/provider/jobs">Open job</Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="section-heading row">
            <div><h2>My services</h2><p>Services you have submitted with Fixora.</p></div>
            <Link className="btn btn-outline" to="/provider/services">Manage services</Link>
          </div>
          <div className="service-grid compact-grid">
            {(profile.services || []).slice(0, 4).map((service) => (
              <div className="service-card static" key={service.id}>
                <div className="service-body">
                  <div className="service-meta"><Badge tone="neutral">{service.category.name}</Badge><StatusBadge value={service.approval_status} /></div>
                  <h3>{service.title}</h3>
                  <div className="service-footer"><strong>{money(service.price)}</strong><span>{durationLabel(service.duration_min)}</span></div>
                </div>
              </div>
            ))}
            {(profile.services || []).length === 0 && (
              <div className="panel span-all">
                <Empty title="No services yet" hint="Submit a service for admin approval to add it to the marketplace." action={<Link className="btn btn-primary btn-sm" to="/provider/services">Add a service</Link>} />
              </div>
            )}
          </div>
        </div>

        <aside className="dashboard-side">
          <div className="panel">
            <h2>Wallet</h2>
            <div className="wallet-balance">
              <span>Available</span>
              <strong>{money(profile.wallet.available)}</strong>
              <small>Pending: {money(profile.wallet.pending)}</small>
            </div>
            <div className="summary-row"><span>Total earnings</span><strong>{money(profile.wallet.total_earnings)}</strong></div>
            <Link className="btn btn-primary btn-block" to="/provider/wallet">Open wallet</Link>
          </div>

          <div className="panel">
            <h2>KYC status</h2>
            <div className="kyc-summary">
              <div><Banknote size={18} /><span>Bank</span><StatusBadge value={provider.kyc.bank.verified ? 'verified' : 'pending'} /></div>
              <div><CreditCard size={18} /><span>PAN</span><StatusBadge value={provider.kyc.pan.verified ? 'verified' : 'pending'} /></div>
              <div><Smartphone size={18} /><span>UPI</span><StatusBadge value={provider.kyc.upi.verified ? 'verified' : 'pending'} /></div>
            </div>
            <Link className="btn btn-outline btn-block" to="/provider/kyc">Update KYC</Link>
          </div>

          <div className="panel panel-tint">
            <h2>Profile</h2>
            <div className="summary-row"><span>Category</span><span>{provider.category?.name || '—'}</span></div>
            <div className="summary-row"><span>Experience</span><span>{provider.experience} years</span></div>
            <div className="summary-row"><span>City</span><span>{provider.city || '—'}</span></div>
            <div className="summary-row"><span>Rating</span><span>{provider.rating ? `${provider.rating} (${provider.review_count})` : 'New'}</span></div>
            <Badge tone={kycVerified ? 'emerald' : 'amber'}>{kycVerified ? 'All documents verified' : 'KYC in progress'}</Badge>
          </div>
        </aside>
      </div>
    </div>
  );
}

function MapPinSmall() {
  return <span className="inline-icon"><MapPin size={13} /></span>;
}

export function ProviderJobsPage() {
  const [jobs, setJobs] = useState([]);
  const [filter, setFilter] = useState('active');
  const [loading, setLoading] = useState(true);
  const [actionJob, setActionJob] = useState(null);
  const [action, setAction] = useState(null);
  const [workNote, setWorkNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  const load = () => {
    setLoading(true);
    api('/providers/me/jobs')
      .then((data) => setJobs(data.items))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const visible = jobs.filter((job) => {
    if (filter === 'active') return ['pending', 'confirmed', 'accepted', 'in_progress'].includes(job.status);
    if (filter === 'completed') return job.status === 'completed';
    return true;
  });

  const startAction = (job, actionType) => {
    setActionJob(job);
    setAction(actionType);
    setWorkNote('');
    setError('');
  };

  const confirmAction = async () => {
    if (!actionJob || !action) return;
    if (action === 'complete' && !workNote.trim()) {
      setError('Please add a short work note before completing the job.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await api(`/providers/me/jobs/${actionJob.id}/status`, {
        method: 'PUT',
        body: { action, workNote: action === 'complete' ? workNote : '' }
      });
      toast(action === 'complete' ? 'Job completed. Wallet funds released.' : 'Job updated.');
      setActionJob(null);
      setAction(null);
      setWorkNote('');
      load();
    } catch (error) {
      setError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const actionLabel = action === 'accept' ? 'Accept job' : action === 'start' ? 'Start job' : 'Complete job';

  return (
    <div>
      <div className="container">
        <div className="page-header">
          <div>
            <Badge tone="cyan">Provider jobs</Badge>
            <h1>My jobs</h1>
            <p>Accept new requests, start work, and complete jobs with a work note.</p>
          </div>
          <Link className="btn btn-ghost" to="/provider"><ArrowLeft size={17} /> Dashboard</Link>
        </div>

        <div className="filter-row">
          {[
            { id: 'active', label: 'Active jobs' },
            { id: 'completed', label: 'Completed' },
            { id: 'all', label: 'All jobs' }
          ].map((item) => (
            <button key={item.id} className={`chip ${filter === item.id ? 'active' : ''}`} onClick={() => setFilter(item.id)}>
              {item.label}
            </button>
          ))}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="center-screen compact"><Spinner label="Loading jobs..." /></div>
        ) : visible.length === 0 ? (
          <Empty
            title="No jobs here"
            hint={filter === 'completed' ? 'Completed jobs will appear after you mark them done.' : 'New booking requests will show up once your profile is approved.'}
            icon={Calendar}
          />
        ) : (
          <div className="job-grid">
            {visible.map((job) => (
              <div className="panel job-card" key={job.id}>
                <div className="job-card-top">
                  <div className="job-service">
                    <span className="service-art-icon small"><Calendar size={20} /></span>
                    <div>
                      <h3>{job.service.title}</h3>
                      <p className="muted small">{job.customer.name} · {dateLabel(job.date)} · {job.time_slot}</p>
                    </div>
                  </div>
                  <StatusBadge value={job.status} />
                </div>

                <div className="job-customer">
                  <div><span className="muted small">Customer</span><strong>{job.customer.name}</strong><span className="muted small">{job.customer.phone}</span></div>
                  <div><span className="muted small">Address</span><strong>{job.address}</strong><span className="muted small">{job.city} - {job.pincode}</span></div>
                  <div><span className="muted small">Payment</span><strong>{money(job.payment.amount)}</strong><StatusBadge value={job.payment.status} /></div>
                  <div><span className="muted small">Your earnings</span><strong className="profit">{money(job.provider_earnings)}</strong><span className="muted small">after completion</span></div>
                </div>

                {job.work_proof && (
                  <div className="alert alert-success">
                    <strong>Work note</strong>
                    <p>{job.work_proof}</p>
                  </div>
                )}

                <div className="job-actions">
                  {job.actions.accept && (
                    <button className="btn btn-primary btn-sm" onClick={() => startAction(job, 'accept')}>Accept job</button>
                  )}
                  {job.actions.start && (
                    <button className="btn btn-emerald btn-sm" onClick={() => startAction(job, 'start')}>Start job</button>
                  )}
                  {job.actions.complete && (
                    <button className="btn btn-amber btn-sm" onClick={() => startAction(job, 'complete')}>Complete job</button>
                  )}
                  {!job.actions.accept && !job.actions.start && !job.actions.complete && (
                    <Badge tone="neutral">No action needed</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={Boolean(actionJob)} onClose={() => setActionJob(null)} title={actionLabel}>
        <div className="form">
          {actionJob && (
            <div className="alert alert-info">
              <strong>{actionJob.service.title}</strong>
              <p>{actionJob.customer.name} · {dateLabel(actionJob.date)} · {actionJob.time_slot}</p>
              <p>{actionJob.address}, {actionJob.city} - {actionJob.pincode}</p>
            </div>
          )}
          {action === 'complete' && (
            <>
              <label>
                <span>Work note / proof description</span>
                <textarea rows={4} value={workNote} onChange={(event) => setWorkNote(event.target.value)} placeholder="Describe the work completed, parts used, or customer feedback" autoFocus />
              </label>
              <p className="muted small">Your earnings will move from pending to available balance after completion.</p>
            </>
          )}
          {action === 'accept' && <p className="muted small">Accepting this job will mark it as accepted and notify the customer.</p>}
          {action === 'start' && <p className="muted small">Starting the job moves it to in-progress and notifies the customer.</p>}
          {error && <div className="alert alert-error">{error}</div>}
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => setActionJob(null)} disabled={submitting}>Cancel</button>
            <button className="btn btn-primary" onClick={confirmAction} disabled={submitting}>
              {submitting ? <><Loader2 className="spin" size={17} /> Updating...</> : actionLabel}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function ProviderKycPage() {
  const { user, updateSession } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api('/providers/me')
      .then((data) => {
        setProfile(data.provider);
        setForm({
          bank_account: data.provider.kyc.bank.account || '',
          bank_name: data.provider.kyc.bank.bank_name || '',
          bank_ifsc: data.provider.kyc.bank.ifsc || '',
          pan_number: data.provider.kyc.pan.number || '',
          pan_name: data.provider.kyc.pan.name || '',
          upi_id: data.provider.kyc.upi.id || ''
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const data = await api('/providers/me/kyc', { method: 'PUT', body: form });
      updateSession(user, data.provider);
      toast('KYC details submitted for admin verification.');
      setProfile(data.provider);
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="container">
        <Spinner label="Loading KYC..." />
      </div>
    );
  }
  if (!profile) return null;

  return (
    <div>
      <div className="container">
        <div className="page-header">
          <div>
            <Badge tone="cyan">KYC & documents</Badge>
            <h1>Bank, PAN and UPI details</h1>
            <p>Keep your payout details accurate. Admin verifies each document type individually.</p>
          </div>
          <Link className="btn btn-ghost" to="/provider"><ArrowLeft size={17} /> Dashboard</Link>
        </div>

        {!profile.is_approved && (
          <div className="alert alert-warning">
            <strong>Provider profile pending approval.</strong>
            <p>You can update KYC details now. Withdrawals and job acceptance require an approved profile.</p>
          </div>
        )}

        <div className="kyc-grid">
          <div className="panel">
            <h2>Payout details</h2>
            <form className="form" onSubmit={submit}>
              {error && <div className="alert alert-error">{error}</div>}
              <h3>Bank account</h3>
              <div className="form-grid">
                <label><span>Account number</span><input value={form.bank_account || ''} onChange={update('bank_account')} required /></label>
                <label><span>Bank name</span><input value={form.bank_name || ''} onChange={update('bank_name')} required /></label>
                <label><span>IFSC code</span><input value={form.bank_ifsc || ''} onChange={update('bank_ifsc')} required /></label>
              </div>
              <h3>PAN details</h3>
              <div className="form-grid">
                <label><span>PAN number</span><input value={form.pan_number || ''} onChange={update('pan_number')} required /></label>
                <label><span>PAN holder name</span><input value={form.pan_name || ''} onChange={update('pan_name')} required /></label>
              </div>
              <h3>UPI details</h3>
              <label><span>UPI ID</span><input value={form.upi_id || ''} onChange={update('upi_id')} placeholder="name@upi" required /></label>
              <div className="kyc-status-list">
                <div><Banknote size={18} /><span>Bank</span><StatusBadge value={profile.kyc.bank.verified ? 'verified' : 'pending'} /></div>
                <div><CreditCard size={18} /><span>PAN</span><StatusBadge value={profile.kyc.pan.verified ? 'verified' : 'pending'} /></div>
                <div><Smartphone size={18} /><span>UPI</span><StatusBadge value={profile.kyc.upi.verified ? 'verified' : 'pending'} /></div>
              </div>
              <button className="btn btn-primary btn-block btn-lg" disabled={saving}>
                {saving ? <><Loader2 className="spin" size={18} /> Submitting...</> : 'Submit KYC details'}
              </button>
              <p className="muted small center">Saving resets document verification status to pending until admin review.</p>
            </form>
          </div>

          <aside>
            <div className="panel sticky-panel">
              <h2>Verification overview</h2>
              <div className="summary-row"><span>Profile status</span><StatusBadge value={profile.is_approved ? 'approved' : 'pending'} /></div>
              <div className="summary-row"><span>KYC status</span><StatusBadge value={profile.verification_status} /></div>
              <div className="trust-list">
                <span><ShieldCheck size={16} /> Bank, PAN and UPI are checked separately</span>
                <span><BadgeCheck size={16} /> Approved providers can withdraw</span>
                <span><Clock size={16} /> Review usually takes a few moments</span>
              </div>
            </div>
            <div className="panel">
              <h2>Why KYC matters</h2>
              <p className="muted small">KYC protects customers and the platform by confirming payout details and identity documents before withdrawals are released.</p>
              <Link className="btn btn-outline btn-block" to="/provider/wallet">Go to wallet</Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export function ProviderWalletPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [amount, setAmount] = useState(500);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    Promise.all([api('/wallet/me'), api('/providers/me')])
      .then(([wallet, profile]) => setData({ ...wallet, profile }))
      .catch(() => {});
  };

  useEffect(() => { load(); }, []);

  const amountNumber = Number(amount) || 0;
  const commission = Math.round((amountNumber * 30) / 100);
  const net = amountNumber - commission;
  const available = data?.wallet?.available || 0;

  const withdraw = async (event) => {
    event.preventDefault();
    setError('');
    if (!Number.isInteger(amountNumber) || amountNumber < 100) {
      setError('Enter a whole withdrawal amount of at least 100.');
      return;
    }
    if (amountNumber > available) {
      setError('Amount exceeds your available balance.');
      return;
    }
    setSubmitting(true);
    try {
      await api('/wallet/me/withdraw', { method: 'POST', body: { amount: amountNumber } });
      toast('Withdrawal request submitted. Admin approval is required.');
      setAmount(0);
      load();
    } catch (error) {
      setError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!data) {
    return (
      <div className="container">
        <Spinner label="Loading wallet..." />
      </div>
    );
  }

  return (
    <div>
      <div className="container">
        <div className="page-header">
          <div>
            <Badge tone="emerald">Wallet & earnings</Badge>
            <h1>Wallet and withdrawals</h1>
            <p>Earnings move from pending to available when a job is completed. Withdrawals carry a 30% platform commission.</p>
          </div>
          <Link className="btn btn-ghost" to="/provider"><ArrowLeft size={17} /> Dashboard</Link>
        </div>

        <div className="wallet-grid">
          <div className="panel">
            <h2>Request withdrawal</h2>
            <div className="wallet-balance big">
              <span>Available balance</span>
              <strong>{money(data.wallet.available)}</strong>
              <small>Pending: {money(data.wallet.pending)} · Lifetime: {money(data.wallet.total_earnings)}</small>
            </div>
            <form className="form" onSubmit={withdraw}>
              <div className="amount-presets">
                {[500, 1000, 2000].map((value) => (
                  <button key={value} type="button" className={`chip ${amountNumber === value ? 'active' : ''}`} onClick={() => setAmount(value)}>
                    {money(value)}
                  </button>
                ))}
              </div>
              <label>
                <span>Withdrawal amount (INR)</span>
                <input type="number" min={100} step={1} value={amount} onChange={(event) => setAmount(event.target.value)} required />
              </label>
              <div className="withbreakdown">
                <div><span>Requested</span><strong>{money(amountNumber)}</strong></div>
                <div><span>Platform commission (30%)</span><strong>-{money(commission)}</strong></div>
                <div className="total"><span>Net to you</span><strong>{money(net)}</strong></div>
              </div>
              {error && <div className="alert alert-error">{error}</div>}
              <button className="btn btn-primary btn-block btn-lg" disabled={submitting || amountNumber > available || amountNumber < 100}>
                {submitting ? <><Loader2 className="spin" size={18} /> Submitting...</> : 'Request withdrawal'}
              </button>
              <p className="muted small center">Funds are held when you request and released after admin approval. Rejected requests return funds to your wallet.</p>
            </form>
          </div>

          <aside>
            <div className="panel sticky-panel">
              <h2>Earnings summary</h2>
              <div className="summary-row"><span>Completed jobs</span><span>{data.summary.completed_jobs}</span></div>
              <div className="summary-row"><span>Total earned</span><strong>{money(data.summary.total_earned)}</strong></div>
              <div className="summary-row"><span>Approved payouts (net)</span><strong>{money(data.summary.approved_total)}</strong></div>
              <div className="summary-row"><span>Rejected requests</span><span>{data.summary.rejected_total}</span></div>
              <div className="summary-row"><span>Pending requests</span><span>{data.summary.pending_requests}</span></div>
            </div>
            <div className="panel">
              <h2>Payout details</h2>
              <div className="summary-row"><span>Bank</span><span>{data.profile?.kyc?.bank?.bank_name || data.withdrawals?.[0]?.bank_name || 'Not added'}</span></div>
              <div className="summary-row"><span>IFSC</span><span>{data.profile?.kyc?.bank?.ifsc || data.withdrawals?.[0]?.bank_ifsc || '—'}</span></div>
              <div className="summary-row"><span>UPI</span><span>{data.profile?.kyc?.upi?.id || data.withdrawals?.[0]?.upi_id || '—'}</span></div>
              <Link className="btn btn-outline btn-block" to="/provider/kyc">Update KYC</Link>
            </div>
          </aside>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <h2>Withdrawal history</h2>
            <Badge tone="neutral">{data.withdrawals.length} request(s)</Badge>
          </div>
          {data.withdrawals.length === 0 ? (
            <Empty title="No withdrawals yet" hint="Request your first payout from your available balance." icon={Wallet} />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Request</th><th>Date</th><th>Requested</th><th>Commission</th><th>Net</th><th>Status</th></tr></thead>
                <tbody>
                  {data.withdrawals.map((withdrawal) => (
                    <tr key={withdrawal.id}>
                      <td><strong>#{withdrawal.id}</strong></td>
                      <td>{dateLabel(withdrawal.created_at)}</td>
                      <td>{money(withdrawal.amount)}</td>
                      <td className="muted">-{money(withdrawal.commission)}</td>
                      <td className="profit">{money(withdrawal.net_amount)}</td>
                      <td><StatusBadge value={withdrawal.status} /></td>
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

export function ProviderServicesPage() {
  const toast = useToast();
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({ title: '', category_id: '', price: '', duration_min: 60, description: '', icon: 'sparkles' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([api('/providers/me/services'), api('/categories')])
      .then(([data, categoryData]) => {
        setServices(data.items);
        setCategories(categoryData.categories);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api('/providers/me/services', { method: 'POST', body: { ...form, price: Number(form.price), duration_min: Number(form.duration_min) } });
      toast('Service submitted for admin approval.');
      setForm({ title: '', category_id: '', price: '', duration_min: 60, description: '', icon: 'sparkles' });
      load();
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (service) => {
    if (!window.confirm(`Delete "${service.title}"?`)) return;
    try {
      await api(`/providers/me/services/${service.id}`, { method: 'DELETE' });
      toast('Service deleted.');
      load();
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  return (
    <div>
      <div className="container">
        <div className="page-header">
          <div>
            <Badge tone="violet">My services</Badge>
            <h1>Offer your services</h1>
            <p>Submit a service for admin approval. Approved services become bookable on the marketplace.</p>
          </div>
          <Link className="btn btn-ghost" to="/provider"><ArrowLeft size={17} /> Dashboard</Link>
        </div>

        <div className="provider-services-grid">
          <div className="panel">
            <h2>New service request</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form className="form" onSubmit={submit}>
              <div className="form-grid">
                <label className="span-two"><span>Service title</span><input value={form.title} onChange={update('title')} placeholder="e.g. Deep kitchen cleaning" required /></label>
                <label>
                  <span>Category</span>
                  <select value={form.category_id} onChange={update('category_id')} required>
                    <option value="">Select category</option>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </label>
                <label><span>Icon</span>
                  <select value={form.icon} onChange={update('icon')}>
                    <option value="sparkles">Sparkles</option>
                    <option value="zap">Zap</option>
                    <option value="droplets">Droplets</option>
                    <option value="wrench">Wrench</option>
                    <option value="bug">Bug</option>
                    <option value="flower2">Flower</option>
                    <option value="armchair">Armchair</option>
                  </select>
                </label>
                <label><span>Price (INR)</span><input type="number" min={1} value={form.price} onChange={update('price')} required /></label>
                <label><span>Duration (minutes)</span><input type="number" min={15} value={form.duration_min} onChange={update('duration_min')} required /></label>
                <label className="span-two"><span>Description</span><textarea rows={4} value={form.description} onChange={update('description')} placeholder="What is included, service area, and customer instructions" /></label>
              </div>
              <button className="btn btn-primary btn-block" disabled={saving}>
                {saving ? <><Loader2 className="spin" size={18} /> Submitting...</> : 'Submit for approval'}
              </button>
            </form>
          </div>

          <div className="panel">
            <h2>My service requests</h2>
            {loading ? <Spinner label="Loading services..." /> : services.length === 0 ? (
              <Empty title="No services submitted" hint="Use the form to add your first service." icon={Plus} />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Service</th><th>Category</th><th>Price</th><th>Status</th><th></th></tr></thead>
                  <tbody>
                    {services.map((service) => (
                      <tr key={service.id}>
                        <td><strong>{service.title}</strong>{service.rejection_reason && <div className="muted small">Reason: {service.rejection_reason}</div>}</td>
                        <td>{service.category.name}</td>
                        <td>{money(service.price)}</td>
                        <td><StatusBadge value={service.approval_status} /></td>
                        <td>
                          {service.approval_status === 'pending' && (
                            <button className="icon-btn danger" onClick={() => remove(service)} aria-label="Delete service"><Trash2 size={16} /></button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}