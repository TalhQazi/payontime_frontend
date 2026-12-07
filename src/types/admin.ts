export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  mfaEnabled?: boolean;
}

export interface AdminOrganizationSummary {
  id: string;
  name: string;
  legalBusinessName: string;
  status: string;
  isComplianceApproved: boolean;
}

export interface AdminSession {
  user: AdminUser;
  organization: AdminOrganizationSummary | null;
  accessToken: string;
  refreshToken: string;
}

export interface UploadedDocumentRecord {
  id: string;
  organizationId: string;
  organizationName: string;
  fileName: string;
  docType: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256Checksum?: string;
  status: string;
  notes?: string;
  hasBinaryFile?: boolean;
  uploadedAt: string;
}

export interface OrganizationRecord {
  id: string;
  name: string;
  legalBusinessName: string;
  businessType?: string;
  taxIdMasked: string;
  phone?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  status: 'PENDING_VERIFICATION' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | string;
  isComplianceApproved: boolean;
  createdAt: string;
  owner: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    role?: string;
  } | null;
  subscription?: {
    plan: string;
    status: string;
    usage?: { searchCount: number; reportCount: number };
    limits?: { monthlySearches: number; monthlyReports: number };
  } | null;
  documentsCount: number;
  documents: UploadedDocumentRecord[];
  reviewNotes?: string;
  rejectionReason?: string;
}

export interface MonthlyChartPoint {
  key: string;
  label: string;
  reports: number;
  searches: number;
  registrations: number;
  volumeDollars: number;
}

export interface StatusSlice {
  label: string;
  value: number;
  key: string;
}

export interface PaymentHealthItem {
  label: string;
  value: number;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

export interface ReportRecord {
  id: string;
  receiptNumber: string;
  status: string;
  complianceApprovalStatus: string;
  submittedAt: string;
  organizationName: string;
  invoice: {
    id: string;
    invoiceNumber: string;
    customerName: string;
    customerPostalCode?: string;
    amountMinorUnits: number;
    currentBalanceMinorUnits: number;
    dueDate: string;
    status: string;
    isPaidLate?: boolean;
  } | null;
}

export interface DisputeRecord {
  id: string;
  customerName: string;
  disputeType: string;
  status: string;
  explanation: string;
  deadline?: string;
  createdAt: string;
  organizationName: string;
  invoiceNumber: string;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  resource: string;
  resourceId?: string;
  organizationName: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface AdminOverviewData {
  isFallbackMode?: boolean;
  kpis: {
    totalUsers: number;
    totalOrganizations: number;
    pendingApprovalsCount: number;
    pendingOnlyCount: number;
    inReviewCount: number;
    approvedOrganizationsCount: number;
    rejectedOrganizationsCount: number;
    totalReports: number;
    totalInvoices: number;
    totalVolumeMinorUnits: number;
    outstandingVolumeMinorUnits: number;
    settledVolumeMinorUnits: number;
    totalSearches: number;
    openDisputesCount: number;
    resolvedDisputesCount: number;
    totalUploadedDocuments: number;
  };
  charts: {
    monthlyActivity: MonthlyChartPoint[];
    organizationStatus: StatusSlice[];
    paymentHealth: PaymentHealthItem[];
  };
  organizations: OrganizationRecord[];
  documents: UploadedDocumentRecord[];
  recentReports: ReportRecord[];
  disputes: DisputeRecord[];
  auditLogs: AuditLogRecord[];
}

export interface SystemHealthStatus {
  status: string;
  version: string;
  database: string;
  timestamp: string;
  complianceGate?: {
    liveConsumerReportingEnabled: boolean;
  };
}
