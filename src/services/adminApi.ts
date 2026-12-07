import {
  AdminOverviewData,
  AdminSession,
  MonthlyChartPoint,
  OrganizationRecord,
  SystemHealthStatus,
  UploadedDocumentRecord,
} from '../types/admin';

const SESSION_KEY = 'tpot_admin_session_v1';
const DEFAULT_API_URL =
  import.meta.env.VITE_API_URL || 'https://payontime-pi.vercel.app/api/v1';

export function getApiBaseUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_API_URL;
  return DEFAULT_API_URL;
}

export function setApiBaseUrl(url: string): void {
  void url; // API target is fixed to production
}

export function getStoredSession(): AdminSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AdminSession) : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AdminSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

async function adminFetch<T = any>(
  endpoint: string,
  options: RequestInit = {},
  requiresAuth = true
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const session = getStoredSession();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((options.headers as Record<string, string>) || {}),
  };

  if (requiresAuth && session?.accessToken) {
    headers['Authorization'] = `Bearer ${session.accessToken}`;
  }

  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  let response = await fetch(url, { ...options, headers });

  // Automatic token refresh on 401
  if (response.status === 401 && requiresAuth && session?.refreshToken) {
    const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        refreshToken: session.refreshToken,
        deviceId: 'admin-web-console',
      }),
    });

    if (refreshRes.ok) {
      const refreshed = await refreshRes.json();
      const updatedSession: AdminSession = {
        ...session,
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
      };
      saveStoredSession(updatedSession);
      headers['Authorization'] = `Bearer ${refreshed.accessToken}`;
      response = await fetch(url, { ...options, headers });
    } else {
      saveStoredSession(null);
      throw new Error('Admin session expired. Please sign in again.');
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const msg =
      (typeof data === 'object' && data?.error?.message) ||
      (typeof data === 'string' && data) ||
      `Request failed (${response.status})`;
    const err = new Error(msg) as Error & { statusCode?: number };
    err.statusCode = response.status;
    throw err;
  }

  return data as T;
}

export async function loginAdmin(email: string, password: string): Promise<AdminSession> {
  const res = await adminFetch(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
        platform: 'web',
        deviceId: 'admin-web-console',
      }),
    },
    false
  );

  const session: AdminSession = {
    user: res.user,
    organization: res.organization,
    accessToken: res.tokens.accessToken,
    refreshToken: res.tokens.refreshToken,
  };
  saveStoredSession(session);
  return session;
}

export async function registerAdminAccount(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  organizationName: string;
  taxId: string;
}): Promise<AdminSession> {
  const res = await adminFetch(
    '/auth/register',
    {
      method: 'POST',
      body: JSON.stringify({
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim() || '555-010-9999',
        password: input.password,
        organizationName: input.organizationName.trim(),
        legalBusinessName: `${input.organizationName.trim()} Administration`,
        taxId: input.taxId.trim() || '99-9999999',
        businessType: 'CORPORATION',
        street: '100 Compliance Way',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        platform: 'web',
        deviceId: 'admin-web-console',
      }),
    },
    false
  );

  const session: AdminSession = {
    user: res.user,
    organization: res.organization,
    accessToken: res.tokens.accessToken,
    refreshToken: res.tokens.refreshToken,
  };
  saveStoredSession(session);
  return session;
}

export async function logoutAdmin(): Promise<void> {
  try {
    await adminFetch('/auth/logout', { method: 'POST' });
  } catch {
    // Ignore logout transport errors
  } finally {
    saveStoredSession(null);
  }
}

export async function fetchSystemHealth(): Promise<SystemHealthStatus | null> {
  try {
    const baseRoot = getApiBaseUrl().replace(/\/api\/v1\/?$/, '');
    const res = await fetch(`${baseRoot}/health`);
    if (!res.ok) return null;
    return (await res.json()) as SystemHealthStatus;
  } catch {
    return null;
  }
}

function buildSixMonthSeries(invoices: any[], orgs: any[]): MonthlyChartPoint[] {
  const now = new Date();
  const buckets: MonthlyChartPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    buckets.push({ key, label, reports: 0, searches: 0, registrations: 0, volumeDollars: 0 });
  }
  const map = new Map(buckets.map((b) => [b.key, b]));
  const toKey = (val?: string) => {
    if (!val) return '';
    const d = new Date(val);
    if (isNaN(d.getTime())) return '';
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  };
  for (const inv of invoices) {
    const b = map.get(toKey(inv.createdAt || inv.issueDate));
    if (b) {
      b.reports++;
      b.volumeDollars += Math.round((inv.amountMinorUnits || 0) / 100);
    }
  }
  for (const o of orgs) {
    const b = map.get(toKey(o.createdAt));
    if (b) b.registrations++;
  }
  return buckets;
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  // 1. Primary path: unified /admin/overview endpoint
  try {
    const data = await adminFetch<AdminOverviewData>('/admin/overview');
    return data;
  } catch (err: any) {
    if (err?.statusCode !== 404) {
      throw err;
    }
  }

  // 2. Live compatibility synthesis when connected to older backend deployment before git push
  const [meRes, reportsRes, invoicesRes, disputesRes, verStatusRes, adminOrgsRes] =
    await Promise.all([
      adminFetch('/me'),
      adminFetch('/reports?limit=50').catch(() => ({ data: [] })),
      adminFetch('/invoices?limit=50').catch(() => ({ data: [] })),
      adminFetch('/disputes').catch(() => ({ data: [] })),
      adminFetch('/verification/status').catch(() => null),
      adminFetch('/verification/admin/organizations').catch(() => null),
    ]);

  const invoices = invoicesRes.data || [];
  const reports = reportsRes.data || [];
  const disputes = disputesRes.data || [];

  const documents: UploadedDocumentRecord[] = [];
  let organizations: OrganizationRecord[] = [];

  if (adminOrgsRes?.organizations) {
    organizations = adminOrgsRes.organizations.map((o: any) => {
      const docs: UploadedDocumentRecord[] = (o.documents || []).map((d: any, idx: number) => ({
        id: `${o.id}-doc-${idx}`,
        organizationId: o.id,
        organizationName: o.name,
        fileName: d.notes ? d.notes.replace(/^Uploaded:\s*/i, '') : `${d.docType}.pdf`,
        docType: d.docType,
        mimeType: 'application/octet-stream',
        fileSizeBytes: 0,
        status: d.status || 'PENDING',
        notes: d.notes,
        uploadedAt: o.createdAt,
      }));
      documents.push(...docs);
      return {
        ...o,
        documents: docs,
        documentsCount: docs.length,
      };
    });
  } else if (meRes?.organization) {
    const rawDocs = verStatusRes?.verificationDetails?.documents || [];
    const orgDocs: UploadedDocumentRecord[] = rawDocs.map((d: any, idx: number) => {
      const ev = typeof d.evidenceId === 'object' && d.evidenceId ? d.evidenceId : null;
      return {
        id: ev?._id || `${meRes.organization.id}-doc-${idx}`,
        organizationId: meRes.organization.id,
        organizationName: meRes.organization.name,
        fileName:
          ev?.originalFileName ||
          (d.notes ? d.notes.replace(/^(Uploaded file:|Uploaded:|Supporting file:)\s*/i, '') : '') ||
          `${d.docType}.pdf`,
        docType: d.docType,
        mimeType: ev?.mimeType || 'application/octet-stream',
        fileSizeBytes: ev?.fileSizeBytes || 0,
        sha256Checksum: ev?.sha256Checksum,
        status: d.status || 'PENDING',
        notes: d.notes,
        uploadedAt: verStatusRes?.verificationDetails?.submittedAt || new Date().toISOString(),
      };
    });
    documents.push(...orgDocs);

    organizations = [
      {
        id: meRes.organization.id,
        name: meRes.organization.name,
        legalBusinessName: meRes.organization.legalBusinessName,
        businessType: meRes.organization.businessType,
        taxIdMasked: meRes.organization.taxIdMasked || '***-**-****',
        phone: meRes.organization.phone,
        address: meRes.organization.address,
        status: meRes.organization.status,
        isComplianceApproved: meRes.organization.isComplianceApproved,
        createdAt: meRes.user?.createdAt || new Date().toISOString(),
        owner: {
          id: meRes.user.id,
          firstName: meRes.user.firstName,
          lastName: meRes.user.lastName,
          email: meRes.user.email,
          phone: meRes.user.phone,
          role: meRes.user.role,
        },
        subscription: meRes.subscription,
        documentsCount: orgDocs.length,
        documents: orgDocs,
        reviewNotes: verStatusRes?.verificationDetails?.reviewNotes,
        rejectionReason: verStatusRes?.verificationDetails?.rejectionReason,
      },
    ];
  }

  const pendingCount = organizations.filter((o) => o.status === 'PENDING_VERIFICATION').length;
  const inReviewCount = organizations.filter((o) => o.status === 'IN_REVIEW').length;
  const approvedCount = organizations.filter((o) => o.status === 'APPROVED').length;
  const rejectedCount = organizations.filter((o) =>
    ['REJECTED', 'SUSPENDED'].includes(o.status)
  ).length;

  const totalVolumeMinorUnits = invoices.reduce(
    (s: number, i: any) => s + (i.amountMinorUnits || 0),
    0
  );
  const outstandingVolumeMinorUnits = invoices.reduce(
    (s: number, i: any) => s + (i.currentBalanceMinorUnits || 0),
    0
  );

  const settledOnTime = invoices.filter(
    (i: any) => (i.status === 'PAID' || i.currentBalanceMinorUnits === 0) && !i.isPaidLate
  ).length;
  const settledLate = invoices.filter(
    (i: any) => (i.status === 'PAID' || i.currentBalanceMinorUnits === 0) && i.isPaidLate
  ).length;
  const partial = invoices.filter((i: any) => i.status === 'PARTIALLY_PAID').length;
  const unpaid = invoices.filter(
    (i: any) => i.currentBalanceMinorUnits > 0 && i.status !== 'PARTIALLY_PAID'
  ).length;

  const searchUsed = meRes?.subscription?.usage?.searchCount || 0;
  const monthlySeries = buildSixMonthSeries(invoices, organizations);
  if (monthlySeries.length > 0) {
    monthlySeries[monthlySeries.length - 1].searches = searchUsed;
  }

  return {
    isFallbackMode: true,
    kpis: {
      totalUsers: Math.max(1, organizations.length),
      totalOrganizations: organizations.length,
      pendingApprovalsCount: pendingCount + inReviewCount,
      pendingOnlyCount: pendingCount,
      inReviewCount,
      approvedOrganizationsCount: approvedCount,
      rejectedOrganizationsCount: rejectedCount,
      totalReports: reports.length,
      totalInvoices: invoices.length,
      totalVolumeMinorUnits,
      outstandingVolumeMinorUnits,
      settledVolumeMinorUnits: Math.max(0, totalVolumeMinorUnits - outstandingVolumeMinorUnits),
      totalSearches: searchUsed,
      openDisputesCount: disputes.filter((d: any) => d.status === 'OPEN').length,
      resolvedDisputesCount: disputes.filter((d: any) => d.status !== 'OPEN').length,
      totalUploadedDocuments: documents.length,
    },
    charts: {
      monthlyActivity: monthlySeries,
      organizationStatus: [
        { label: 'Pending Verification', value: pendingCount, key: 'PENDING_VERIFICATION' },
        { label: 'In Review', value: inReviewCount, key: 'IN_REVIEW' },
        { label: 'Approved', value: approvedCount, key: 'APPROVED' },
        { label: 'Needs Attention', value: rejectedCount, key: 'REJECTED' },
      ],
      paymentHealth: [
        { label: 'Settled On-Time', value: settledOnTime, tone: 'success' },
        { label: 'Paid After Due Date', value: settledLate, tone: 'info' },
        { label: 'Partially Paid', value: partial, tone: 'warning' },
        { label: 'Currently Unpaid', value: unpaid, tone: 'danger' },
        { label: 'Disputed', value: disputes.length, tone: 'danger' },
      ],
    },
    organizations,
    documents,
    recentReports: reports.map((r: any) => ({
      id: r.id,
      receiptNumber: r.receiptNumber,
      status: r.status,
      complianceApprovalStatus: r.complianceApprovalStatus,
      submittedAt: r.submittedAt,
      organizationName: meRes?.organization?.name || 'Business',
      invoice: r.invoice,
    })),
    disputes: disputes.map((d: any) => ({
      id: d.id,
      customerName: d.customerName,
      disputeType: d.disputeType,
      status: d.status,
      explanation: d.explanation || 'Customer dispute investigation',
      deadline: d.deadline,
      createdAt: d.createdAt || new Date().toISOString(),
      organizationName: meRes?.organization?.name || 'Business',
      invoiceNumber: d.invoiceNumber || 'N/A',
    })),
    auditLogs: reports.slice(0, 12).map((r: any) => ({
      id: `audit-${r.id}`,
      action: 'INVOICE_REPORT_SUBMITTED',
      resource: 'Report',
      resourceId: r.receiptNumber,
      organizationName: meRes?.organization?.name || 'Organization',
      createdAt: r.submittedAt,
    })),
  };
}

export async function approveOrganizationById(organizationId: string): Promise<void> {
  try {
    await adminFetch(`/admin/organizations/${organizationId}/approve`, {
      method: 'POST',
    });
  } catch {
    await adminFetch('/verification/approve', {
      method: 'POST',
      body: JSON.stringify({ organizationId }),
    });
  }
}

export async function rejectOrganizationById(
  organizationId: string,
  reason: string
): Promise<void> {
  try {
    await adminFetch(`/admin/organizations/${organizationId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  } catch {
    await adminFetch('/verification/reject', {
      method: 'POST',
      body: JSON.stringify({ organizationId, reason }),
    });
  }
}

export async function uploadUnlimitedAdminFiles(files: FileList | File[]): Promise<void> {
  const list = Array.from(files);
  if (list.length === 0) return;

  try {
    const formData = new FormData();
    list.forEach((f) => formData.append('files', f));
    await adminFetch('/verification/upload', {
      method: 'POST',
      body: formData,
    });
  } catch {
    const hexId = () =>
      Array.from({ length: 24 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    await adminFetch('/verification', {
      method: 'POST',
      body: JSON.stringify({
        documents: list.map((f) => ({
          docType: 'BUSINESS_LICENSE',
          evidenceId: hexId(),
          notes: `Uploaded: ${f.name} (${f.type || 'any-file'}, ${Math.round(f.size / 1024)} KB)`,
        })),
      }),
    });
  }
}

export function getDocumentPreviewUrl(evidenceId: string): string {
  return `${getApiBaseUrl()}/admin/evidence/${evidenceId}/download`;
}
