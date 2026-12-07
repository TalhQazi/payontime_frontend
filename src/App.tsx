import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Eye,
  FileStack,
  Gavel,
  LogOut,
  Pause,
  Play,
  Receipt,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import {
  approveOrganizationById,
  fetchAdminOverview,
  fetchSystemHealth,
  getStoredSession,
  logoutAdmin,
  rejectOrganizationById,
  uploadUnlimitedAdminFiles,
} from './services/adminApi';
import {
  AdminOverviewData,
  AdminSession,
  OrganizationRecord,
  SystemHealthStatus,
  UploadedDocumentRecord,
} from './types/admin';
import {
  ActivityAreaChart,
  AnimatedNumber,
  ApprovalDonutChart,
  PaymentHealthBarChart,
} from './components/Charts';
import { DocumentModal, formatBytes } from './components/DocumentModal';
import { LoginScreen } from './components/LoginScreen';

type View = 'overview' | 'admin' | 'approvals' | 'documents' | 'reports' | 'disputes' | 'audit';

const STATUS_META: Record<string, { label: string; cls: string }> = {
  PENDING_VERIFICATION: { label: 'Pending Approval', cls: 'chip-warning' },
  IN_REVIEW: { label: 'In Review', cls: 'chip-info' },
  APPROVED: { label: 'Approved', cls: 'chip-success' },
  REJECTED: { label: 'Rejected', cls: 'chip-danger' },
  SUSPENDED: { label: 'Suspended', cls: 'chip-danger' },
};

function StatusChip({ status }: { status: string }) {
  const m = STATUS_META[status] || { label: status.replace(/_/g, ' '), cls: 'chip-neutral' };
  return <span className={`chip ${m.cls}`}>{m.label}</span>;
}

const money = (minor: number) =>
  `$${(minor / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

function Splash({ exiting }: { exiting: boolean }) {
  return (
    <div className={`splash-overlay ${exiting ? 'exiting' : ''}`} role="status" aria-label="Loading">
      <div className="splash-logo-stage">
        <div className="splash-pulse-ring" />
        <div className="splash-logo-box">
          <img src="/brand-logo.png" alt="TheyPayOnTime" />
        </div>
      </div>
      <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
        TheyPayOnTime<span style={{ color: 'var(--brand-green)' }}>™</span> Admin
      </h1>
      <div className="splash-progress-track">
        <div className="splash-progress-bar" />
      </div>
    </div>
  );
}

function ResponsiveTable({
  caption,
  headers,
  children,
}: {
  caption: string;
  headers: string[];
  children: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <div tabIndex={0} role="region" aria-labelledby={id} className="table-wrapper">
      <table className="data-table">
        <caption id={id}>{caption}</caption>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>{text}</div>
  );
}

export default function App() {
  const [splash, setSplash] = useState<'show' | 'exit' | 'gone'>('show');
  const [motionPaused, setMotionPaused] = useState(false);
  const [session, setSession] = useState<AdminSession | null>(getStoredSession());
  const [view, setView] = useState<View>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [health, setHealth] = useState<SystemHealthStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyOrgId, setBusyOrgId] = useState<string | null>(null);
  const [inspectDoc, setInspectDoc] = useState<UploadedDocumentRecord | null>(null);
  const [filter, setFilter] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [quickOrgId, setQuickOrgId] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const t1 = setTimeout(() => setSplash('exit'), 1300);
    const t2 = setTimeout(() => setSplash('gone'), 1750);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overview, h] = await Promise.all([fetchAdminOverview(), fetchSystemHealth()]);
      setData(overview);
      setHealth(h);
    } catch (e: any) {
      setError(e?.message || 'Failed to load data');
      if (/expired/i.test(e?.message || '')) setSession(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  const handleApprove = async (orgId: string) => {
    setBusyOrgId(orgId);
    try {
      await approveOrganizationById(orgId);
      notify('Business approved');
      setInspectDoc(null);
      await load();
    } catch (e: any) {
      notify(e?.message || 'Approval failed');
    } finally {
      setBusyOrgId(null);
    }
  };

  const handleReject = async (orgId: string) => {
    const reason = window.prompt('Reason for rejection / re-upload request:', 'Please re-upload clear verification documents.');
    if (!reason) return;
    setBusyOrgId(orgId);
    try {
      await rejectOrganizationById(orgId, reason);
      notify('Business rejected');
      setInspectDoc(null);
      await load();
    } catch (e: any) {
      notify(e?.message || 'Rejection failed');
    } finally {
      setBusyOrgId(null);
    }
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      await uploadUnlimitedAdminFiles(files);
      notify(`${files.length} file(s) uploaded`);
      await load();
    } catch (e: any) {
      notify(e?.message || 'Upload failed');
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    setSession(null);
    setData(null);
  };

  const q = query.trim().toLowerCase();

  const filteredOrgs = useMemo(() => {
    if (!data) return [];
    return data.organizations.filter((o) => {
      if (filter !== 'ALL' && o.status !== filter) return false;
      if (!q) return true;
      return [o.name, o.legalBusinessName, o.owner?.email, o.owner?.firstName, o.owner?.lastName, o.id]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [data, filter, q]);

  const filteredDocs = useMemo(() => {
    if (!data) return [];
    return data.documents.filter(
      (d) =>
        !q ||
        [d.fileName, d.organizationName, d.docType].some((v) => v.toLowerCase().includes(q))
    );
  }, [data, q]);

  const pendingOrgs = data?.organizations.filter((o) =>
    ['PENDING_VERIFICATION', 'IN_REVIEW'].includes(o.status)
  ) || [];

  const renderOrgRow = (o: OrganizationRecord, compact = false) => {
    const actionable = o.status !== 'APPROVED';
    return (
      <tr key={o.id}>
        <th scope="row" data-label="Business">
          <div style={{ fontWeight: 700 }}>{o.name}</div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{o.legalBusinessName}</div>
        </th>
        <td data-label="Owner">
          {o.owner ? (
            <>
              <div>
                {o.owner.firstName} {o.owner.lastName}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{o.owner.email}</div>
            </>
          ) : (
            '—'
          )}
        </td>
        {!compact && <td data-label="Tax ID">{o.taxIdMasked}</td>}
        <td data-label="Files">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={o.documents.length === 0}
            onClick={() => o.documents[0] && setInspectDoc(o.documents[0])}
          >
            <FileStack size={14} /> {o.documentsCount}
          </button>
        </td>
        <td data-label="Status">
          <StatusChip status={o.status} />
        </td>
        <td data-label="Actions">
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!actionable || busyOrgId === o.id}
              onClick={() => handleApprove(o.id)}
            >
              <CheckCircle2 size={14} /> Approve
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={o.status === 'REJECTED' || busyOrgId === o.id}
              onClick={() => handleReject(o.id)}
            >
              <XCircle size={14} /> Reject
            </button>
          </div>
        </td>
      </tr>
    );
  };

  if (!session) {
    return (
      <>
        {splash !== 'gone' && <Splash exiting={splash === 'exit'} />}
        <LoginScreen
          onAuthenticated={setSession}
          motionPaused={motionPaused}
          onToggleMotion={() => setMotionPaused((p) => !p)}
        />
      </>
    );
  }

  const k = data?.kpis;
  const kpis = k
    ? [
        { label: 'Pending Approvals', value: k.pendingApprovalsCount, cls: 'accent-warning' },
        { label: 'Verified Businesses', value: k.approvedOrganizationsCount, cls: 'accent-green' },
        { label: 'Reported Volume', value: Math.round(k.totalVolumeMinorUnits / 100), prefix: '$', cls: 'accent-green' },
        { label: 'Uploaded Files', value: k.totalUploadedDocuments, cls: 'accent-info' },
        { label: 'Customer Searches', value: k.totalSearches, cls: 'accent-info' },
        { label: 'Open Disputes', value: k.openDisputesCount, cls: 'accent-danger' },
      ]
    : [];

  const nav: { id: View; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 size={17} /> },
    { id: 'approvals', label: 'Pending Approvals', icon: <Users size={17} />, badge: k?.pendingApprovalsCount },
    { id: 'documents', label: 'Files & Documents', icon: <FileStack size={17} /> },
    { id: 'reports', label: 'Reports & Invoices', icon: <Receipt size={17} /> },
    { id: 'disputes', label: 'Disputes', icon: <Gavel size={17} /> },
    { id: 'audit', label: 'Health & Audit', icon: <ScrollText size={17} /> },
    { id: 'admin', label: 'Admin', icon: <ShieldCheck size={17} /> },
  ];

  return (
    <>
      {splash !== 'gone' && <Splash exiting={splash === 'exit'} />}
      <div className={`admin-layout ${motionPaused ? 'motion-paused' : ''}`}>
        <aside className="sidebar">
          <div>
            <div className="brand-header">
              <img src="/brand-logo.png" alt="" />
              <div>
                <div style={{ fontWeight: 800 }}>TheyPayOnTime</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Admin Command Center</div>
              </div>
            </div>
            <nav className="nav-list" aria-label="Admin sections">
              {nav.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`nav-item ${view === n.id ? 'active' : ''}`}
                  aria-current={view === n.id ? 'page' : undefined}
                  onClick={() => setView(n.id)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                    {n.icon}
                    {n.label}
                  </span>
                  {n.badge ? <span className="nav-badge">{n.badge}</span> : null}
                </button>
              ))}
            </nav>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-subtle)', padding: 8, wordBreak: 'break-all' }}>
            <span className="pulse-dot" /> Live production
          </div>
        </aside>

        <main className="main-area">
          <header className="topbar">
            <div>
              <h1 style={{ margin: 0, fontSize: '1.5rem' }}>{nav.find((n) => n.id === view)?.label}</h1>
              <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Signed in as {session.user.firstName} {session.user.lastName} · {session.user.email}
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <div className="input-wrapper" style={{ width: 230 }}>
                <Search size={16} className="input-left-icon" />
                <input
                  type="search"
                  className="form-input with-left-icon"
                  placeholder="Search…"
                  aria-label="Search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  style={{ minHeight: 40 }}
                />
              </div>
              <button type="button" className="btn btn-secondary btn-sm" aria-pressed={motionPaused} onClick={() => setMotionPaused((p) => !p)}>
                {motionPaused ? <Play size={14} /> : <Pause size={14} />}
                {motionPaused ? 'Play Motion' : 'Pause Motion'}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={load} disabled={loading}>
                <RefreshCw size={14} /> {loading ? 'Loading…' : 'Refresh'}
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleLogout}>
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          </header>

          {error && (
            <div role="alert" className="surface-card accent-danger" style={{ marginBottom: 18, color: 'var(--danger)' }}>
              <AlertTriangle size={16} style={{ verticalAlign: -3 }} /> {error}
            </div>
          )}
          {data?.isFallbackMode && (
            <div className="surface-card accent-info" style={{ marginBottom: 18, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Connected to a backend without the admin endpoints yet — showing your own organization's data. Deploy the updated backend to see all users platform-wide.
            </div>
          )}

          {!data && loading && <Empty text="Loading platform data…" />}

          {view === 'admin' && (
            <section className="two-col-grid">
              <div className="surface-card accent-green">
                <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Administrator Profile</h2>
                <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '10px 18px', margin: 0 }}>
                  <dt style={{ color: 'var(--text-muted)' }}>Name</dt>
                  <dd style={{ margin: 0 }}>{session.user.firstName} {session.user.lastName}</dd>
                  <dt style={{ color: 'var(--text-muted)' }}>Email</dt>
                  <dd style={{ margin: 0 }}>{session.user.email}</dd>
                  <dt style={{ color: 'var(--text-muted)' }}>Role</dt>
                  <dd style={{ margin: 0 }}><span className="chip chip-success">{session.user.role}</span></dd>
                  <dt style={{ color: 'var(--text-muted)' }}>Organization</dt>
                  <dd style={{ margin: 0 }}>{session.organization?.name || '—'}</dd>
                  <dt style={{ color: 'var(--text-muted)' }}>Org status</dt>
                  <dd style={{ margin: 0 }}>{session.organization ? <StatusChip status={session.organization.status} /> : '—'}</dd>
                </dl>
                <button type="button" className="btn btn-danger btn-sm" style={{ marginTop: 18 }} onClick={handleLogout}>
                  <LogOut size={14} /> Sign Out
                </button>
              </div>
              <div className="surface-card">
                <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Admin Permissions</h2>
                <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-muted)', lineHeight: 1.8 }}>
                  <li>Approve or reject pending businesses</li>
                  <li>Inspect and download uploaded documents</li>
                  <li>Monitor reports, disputes and audit trail</li>
                  <li>Upload files of any type and size</li>
                </ul>
              </div>
            </section>
          )}

          {data && view === 'overview' && (
            <>
              <section className="kpi-grid" aria-label="Key metrics">
                {kpis.map((c) => (
                  <div key={c.label} className={`surface-card ${c.cls}`}>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.label}</div>
                    <div style={{ fontSize: '1.9rem', fontWeight: 800, marginTop: 6 }}>
                      <AnimatedNumber value={c.value} prefix={c.prefix} paused={motionPaused} />
                    </div>
                  </div>
                ))}
              </section>
              <section className="charts-grid">
                <div className="surface-card">
                  <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>
                    <Activity size={17} style={{ verticalAlign: -3 }} /> Platform Activity (6 months)
                  </h2>
                  <ActivityAreaChart data={data.charts.monthlyActivity} />
                </div>
                <div className="surface-card">
                  <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Business Verification</h2>
                  <ApprovalDonutChart slices={data.charts.organizationStatus} />
                </div>
              </section>
              <section className="two-col-grid">
                <div className="surface-card">
                  <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Payment Health</h2>
                  <PaymentHealthBarChart items={data.charts.paymentHealth} />
                </div>
                <div className="surface-card">
                  <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Recent Activity</h2>
                  {data.auditLogs.length === 0 ? (
                    <Empty text="No activity yet." />
                  ) : (
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
                      {data.auditLogs.slice(0, 7).map((a) => (
                        <li key={a.id} style={{ fontSize: '0.84rem', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                          <span>
                            <strong>{a.action.replace(/_/g, ' ')}</strong>{' '}
                            <span style={{ color: 'var(--text-muted)' }}>· {a.organizationName}</span>
                          </span>
                          <span style={{ color: 'var(--text-subtle)', whiteSpace: 'nowrap' }}>
                            {new Date(a.createdAt).toLocaleDateString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
              <section className="surface-card">
                <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Awaiting Your Approval</h2>
                {pendingOrgs.length === 0 ? (
                  <Empty text="Nobody is waiting for approval 🎉" />
                ) : (
                  <ResponsiveTable caption="Pending approvals" headers={['Business', 'Owner', 'Files', 'Status', 'Actions']}>
                    {pendingOrgs.slice(0, 5).map((o) => renderOrgRow(o, true))}
                  </ResponsiveTable>
                )}
              </section>
            </>
          )}

          {data && view === 'approvals' && (
            <section className="surface-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                {[
                  ['ALL', 'All'],
                  ['PENDING_VERIFICATION', 'Pending Approval'],
                  ['IN_REVIEW', 'In Review'],
                  ['APPROVED', 'Approved'],
                  ['REJECTED', 'Rejected'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`btn btn-sm ${filter === key ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <form
                style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (quickOrgId.trim()) handleApprove(quickOrgId.trim()).then(() => setQuickOrgId(''));
                }}
              >
                <label htmlFor="quick-org" className="form-label" style={{ margin: 0, alignSelf: 'center' }}>
                  Quick approve by Organization ID
                </label>
                <input
                  id="quick-org"
                  className="form-input"
                  style={{ maxWidth: 300, minHeight: 40 }}
                  placeholder="Organization ID"
                  value={quickOrgId}
                  onChange={(e) => setQuickOrgId(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <ShieldCheck size={14} /> Approve
                </button>
              </form>
              {filteredOrgs.length === 0 ? (
                <Empty text="No users match this filter." />
              ) : (
                <ResponsiveTable caption="Registered businesses" headers={['Business', 'Owner', 'Tax ID', 'Files', 'Status', 'Actions']}>
                  {filteredOrgs.map((o) => renderOrgRow(o))}
                </ResponsiveTable>
              )}
            </section>
          )}

          {data && view === 'documents' && (
            <section className="surface-card">
              <div
                style={{
                  border: '1.5px dashed var(--border-color)',
                  borderRadius: 14,
                  padding: 22,
                  textAlign: 'center',
                  marginBottom: 18,
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleUpload(e.dataTransfer.files);
                }}
              >
                <Upload size={26} style={{ color: 'var(--brand-green)' }} />
                <p style={{ margin: '8px 0 12px', color: 'var(--text-muted)' }}>
                  Drop any files here — any format, any number.
                </p>
                <input ref={fileRef} type="file" multiple accept="*/*" hidden onChange={(e) => handleUpload(e.target.files)} />
                <button type="button" className="btn btn-primary btn-sm" onClick={() => fileRef.current?.click()}>
                  Choose Files
                </button>
              </div>
              {filteredDocs.length === 0 ? (
                <Empty text="No uploaded documents yet." />
              ) : (
                <ResponsiveTable caption="Uploaded documents" headers={['File', 'Business', 'Type', 'Size', 'Uploaded', 'Inspect']}>
                  {filteredDocs.map((d) => (
                    <tr key={d.id}>
                      <th scope="row" data-label="File">{d.fileName}</th>
                      <td data-label="Business">{d.organizationName}</td>
                      <td data-label="Type"><span className="chip chip-neutral">{d.docType.replace(/_/g, ' ')}</span></td>
                      <td data-label="Size">{formatBytes(d.fileSizeBytes)}</td>
                      <td data-label="Uploaded">{new Date(d.uploadedAt).toLocaleDateString()}</td>
                      <td data-label="Inspect">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setInspectDoc(d)}>
                          <Eye size={14} /> Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </ResponsiveTable>
              )}
            </section>
          )}

          {data && view === 'reports' && (
            <section className="surface-card">
              {data.recentReports.length === 0 ? (
                <Empty text="No reports submitted yet." />
              ) : (
                <ResponsiveTable caption="Payment reports" headers={['Receipt', 'Business', 'Customer', 'Amount', 'Balance', 'Status']}>
                  {data.recentReports.map((r) => (
                    <tr key={r.id}>
                      <th scope="row" data-label="Receipt">{r.receiptNumber}</th>
                      <td data-label="Business">{r.organizationName}</td>
                      <td data-label="Customer">{r.invoice?.customerName || '—'}</td>
                      <td data-label="Amount">{r.invoice ? money(r.invoice.amountMinorUnits) : '—'}</td>
                      <td data-label="Balance">{r.invoice ? money(r.invoice.currentBalanceMinorUnits) : '—'}</td>
                      <td data-label="Status"><span className="chip chip-neutral">{(r.invoice?.status || r.status).replace(/_/g, ' ')}</span></td>
                    </tr>
                  ))}
                </ResponsiveTable>
              )}
            </section>
          )}

          {data && view === 'disputes' && (
            <section className="surface-card">
              {data.disputes.length === 0 ? (
                <Empty text="No disputes filed." />
              ) : (
                <ResponsiveTable caption="Disputes" headers={['Customer', 'Business', 'Invoice', 'Type', 'Status', 'Deadline']}>
                  {data.disputes.map((d) => (
                    <tr key={d.id}>
                      <th scope="row" data-label="Customer">{d.customerName}</th>
                      <td data-label="Business">{d.organizationName}</td>
                      <td data-label="Invoice">{d.invoiceNumber}</td>
                      <td data-label="Type">{d.disputeType.replace(/_/g, ' ')}</td>
                      <td data-label="Status">
                        <span className={`chip ${d.status === 'OPEN' ? 'chip-warning' : 'chip-success'}`}>{d.status}</span>
                      </td>
                      <td data-label="Deadline">{d.deadline ? new Date(d.deadline).toLocaleDateString() : '—'}</td>
                    </tr>
                  ))}
                </ResponsiveTable>
              )}
            </section>
          )}

          {data && view === 'audit' && (
            <>
              <section className="surface-card" style={{ marginBottom: 18 }}>
                <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>System Health</h2>
                {health ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    <span className={`chip ${health.status === 'ok' || health.status === 'healthy' ? 'chip-success' : 'chip-warning'}`}>API: {health.status}</span>
                    <span className="chip chip-neutral">Version {health.version}</span>
                    <span className={`chip ${/connected/i.test(health.database) ? 'chip-success' : 'chip-warning'}`}>DB: {health.database}</span>
                    <span className="chip chip-neutral">
                      Live reporting: {health.complianceGate?.liveConsumerReportingEnabled ? 'enabled' : 'gated'}
                    </span>
                  </div>
                ) : (
                  <Empty text="Health endpoint unreachable." />
                )}
              </section>
              <section className="surface-card">
                <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Audit Trail</h2>
                {data.auditLogs.length === 0 ? (
                  <Empty text="No audit entries." />
                ) : (
                  <ResponsiveTable caption="Audit log" headers={['Action', 'Resource', 'Business', 'When']}>
                    {data.auditLogs.map((a) => (
                      <tr key={a.id}>
                        <th scope="row" data-label="Action">{a.action.replace(/_/g, ' ')}</th>
                        <td data-label="Resource">{a.resource}{a.resourceId ? ` · ${a.resourceId}` : ''}</td>
                        <td data-label="Business">{a.organizationName}</td>
                        <td data-label="When">{new Date(a.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </ResponsiveTable>
                )}
              </section>
            </>
          )}
        </main>
      </div>

      <DocumentModal
        document={inspectDoc}
        onClose={() => setInspectDoc(null)}
        onApproveOrganization={handleApprove}
        onRejectOrganization={handleReject}
        busyOrgId={busyOrgId}
      />

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 3000,
            background: 'var(--bg-card)',
            border: '1px solid var(--border-highlight)',
            padding: '12px 18px',
            borderRadius: 12,
            boxShadow: '0 10px 30px rgba(0,0,0,.5)',
          }}
        >
          {toast}
        </div>
      )}
    </>
  );
}
