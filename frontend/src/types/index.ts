export type UserRole = 'CITIZEN' | 'SECRETARY' | 'WORKER' | 'PRESIDENT' | 'BDO';
export type Language = 'en' | 'ta';
export type Priority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type ComplaintStatus =
  | 'REGISTERED'
  | 'UNDER_REVIEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLVED_PENDING_CONFIRMATION'
  | 'CLOSED'
  | 'REJECTED'
  | 'ESCALATED'
  | 'REOPENED';

export interface UserProfile {
  id: number;
  uid: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  fullNameTa: string | null;
  role: UserRole;
  preferredLanguage: Language;
  isDemo: boolean;
  citizenId: number | null;
  staffId: number | null;
  departmentId: number | null;
  assignedDistrictIds: number[];
  assignedBlockIds: number[];
  assignedPanchayatIds: number[];
}

export interface GeoEntity {
  id: number;
  nameEn: string;
  nameTa: string;
  code?: string;
}

export interface District extends GeoEntity {
  code: string;
}
export interface Block extends GeoEntity {
  districtId: number;
  code: string;
}
export interface Panchayat extends GeoEntity {
  blockId: number;
  districtId: number;
  code: string;
  centerLat: number;
  centerLng: number;
}
export interface Village extends GeoEntity {
  panchayatId: number;
}
export interface Ward extends GeoEntity {
  villageId: number;
  panchayatId: number;
  wardNumber: number;
}

export interface Category {
  id: number;
  parentId: number | null;
  departmentId: number | null;
  code: string;
  nameEn: string;
  nameTa: string;
  defaultPriority: Priority;
  sortOrder: number;
}

export interface Department {
  id: number;
  code: string;
  nameEn: string;
  nameTa: string;
  officerName: string;
  officerPhone: string | null;
  descriptionEn: string | null;
  descriptionTa: string | null;
}

export interface WorkerInfo {
  userId: number;
  fullName: string;
  fullNameTa: string | null;
  phone: string | null;
  email?: string | null;
  employeeCode: string;
  designation: string;
  departmentId: number | null;
  assignedPanchayatIds: number[];
  isAvailable: boolean;
  activeTasks: number;
  completedTasks?: number;
  departmentMatch?: boolean;
}

export interface ComplaintMediaItem {
  id: number;
  mediaType: string;
  fileUrl: string;
  mimeType: string;
  caption: string | null;
  createdAt: string;
}

export interface ComplaintHistoryItem {
  id: number;
  previousStatus: string | null;
  newStatus: string;
  updatedByRole: string;
  updatedByName?: string;
  remarks: string | null;
  createdAt: string;
}

export interface ComplaintSummaryItem {
  id: number;
  complaintNumber: string;
  title: string;
  description: string;
  landmark: string;
  contactNumber: string;
  latitude: number | null;
  longitude: number | null;
  priority: Priority;
  status: ComplaintStatus;
  slaDeadline: string;
  originalSlaDeadline: string;
  isOverdue: boolean;
  escalationLevel: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
  categoryId: number;
  subcategoryId: number | null;
  departmentId: number | null;
  panchayatId: number;
  villageId: number;
  wardId: number;
  currentWorkerId: number | null;
  category: Category | null;
  subcategory: Category | null;
  department: Department | null;
  panchayat: Panchayat | null;
  village: Village | null;
  ward: Ward | null;
  worker: { id: number; fullName: string; fullNameTa: string | null; phone: string | null } | null;
  reporterName?: string;
  mediaCount?: number;
  thumbnailUrl?: string | null;
}

export interface ComplaintDetail extends Omit<ComplaintSummaryItem, 'worker'> {
  rejectionReason: string | null;
  aiSuggestedCategory: string | null;
  aiSuggestedPriority: string | null;
  aiSummary: string | null;
  assistedByOffice: boolean;
  district: District | null;
  block: Block | null;
  reporter: { id: number; fullName: string; phone: string | null; role: string } | null;
  currentWorker: { id: number; fullName: string; fullNameTa: string | null; phone: string | null } | null;
  media: ComplaintMediaItem[];
  history: ComplaintHistoryItem[];
  assignments: Array<{
    id: number;
    status: string;
    reassignReason: string | null;
    notes: string | null;
    createdAt: string;
    worker: { id: number; fullName: string } | null;
    assignedBy: { id: number; fullName: string } | null;
    department: Department | null;
  }>;
  workUpdates: Array<{
    id: number;
    updateType: string;
    remarks: string;
    photoUrl: string | null;
    workerName: string;
    createdAt: string;
  }>;
  resolutionEvidence: Array<{
    id: number;
    beforePhotoUrl: string | null;
    afterPhotoUrl: string;
    completionRemarks: string;
    verificationStatus: string;
    submittedByName: string;
    createdAt: string;
  }>;
  feedback: Array<{
    id: number;
    confirmed: boolean;
    rating: number | null;
    comments: string | null;
    reopenReason: string | null;
    cycleNumber: number;
    createdAt: string;
  }>;
  escalations: Array<{
    id: number;
    level: number;
    targetRole: string;
    reason: string;
    status: string;
    createdAt: string;
    remarks: Array<{
      id: number;
      authorRole: string;
      authorName: string;
      remarkText: string;
      createdAt: string;
    }>;
  }>;
  duplicateHints: Array<{
    id: number;
    similarityScore: number;
    distanceMeters: number | null;
    reason: string;
    reviewStatus: string;
    similarComplaint: { id: number; complaintNumber: string; title: string; status: string } | null;
  }>;
}

export interface NotificationItem {
  id: number;
  complaintId: number | null;
  eventType: string;
  titleEn: string;
  titleTa: string;
  messageEn: string;
  messageTa: string;
  channel: string;
  deliveryStatus: string;
  isRead: boolean;
  createdAt: string;
}

export interface ChannelStatus {
  channel: 'SMS' | 'WHATSAPP' | 'VOICE' | 'EMAIL';
  configured: boolean;
  deliveryStatus: string;
  providerNote: string;
}

export interface SlaRule {
  id: number;
  categoryId: number | null;
  priority: Priority;
  targetHours: number;
  reminderBeforeHours: number;
  escalateL1HoursAfterDue: number;
  escalateL2HoursAfterDue: number;
  escalateL3HoursAfterDue: number;
  useWorkingHours: boolean;
}

export interface AnalyticsOverview {
  hasDemoData: boolean;
  summary: {
    total: number;
    registered: number;
    underReview: number;
    assigned: number;
    inProgress: number;
    awaitingConfirmation: number;
    closed: number;
    rejected: number;
    reopened: number;
    overdue: number;
    escalated: number;
    avgResolutionHours: number;
    overduePct: number;
    reopenedPct: number;
  };
  monthlyTrends: Array<{ month: string; total: number; resolved: number; pending: number }>;
  hotspots: Array<{ wardId: number; nameEn: string; nameTa: string; count: number }>;
}

export interface GeographyData {
  districts: District[];
  blocks: Block[];
  panchayats: Panchayat[];
  villages: Village[];
  wards: Ward[];
}

export interface OfflineQueuedComplaint {
  idempotencyKey: string;
  createdAt: string;
  payload: Record<string, unknown>;
  title: string;
  categoryName: string;
  syncStatus: 'QUEUED' | 'SYNCING' | 'FAILED';
  errorMessage?: string;
}
