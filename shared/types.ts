export type ContentType = 'image' | 'text';
export type AutoReviewResult = 'PASSED' | 'REJECTED' | 'NEEDS_REVIEW';
export type FinalStatus = 'PENDING' | 'PASSED' | 'REJECTED' | 'REVIEWING';
export type UserRole = 'REVIEWER' | 'ADMIN';
export type ViolationType =
  | 'PORNOGRAPHY'
  | 'VIOLENCE'
  | 'ADVERTISEMENT'
  | 'POLITICS'
  | 'GAMBLING'
  | 'DRUGS'
  | 'HATE_SPEECH'
  | 'OTHER';

export interface User {
  id: string;
  username: string;
  role: UserRole;
  displayName: string;
  avatar?: string;
  createdAt: number;
}

export interface ContentItem {
  id: string;
  type: ContentType;
  content: string;
  source: string;
  bizId: string;
  submitTime: number;
  autoResult?: AutoReviewResult;
  autoScore?: number;
  autoViolationTypes?: ViolationType[];
  finalStatus: FinalStatus;
  finalViolationTypes?: ViolationType[];
  reviewerId?: string;
  reviewTime?: number;
  lockedBy?: string;
  lockedAt?: number;
  remark?: string;
}

export interface ViolationTypeItem {
  code: ViolationType;
  name: string;
  description: string;
  sortOrder: number;
  enabled: boolean;
}

export interface WebhookConfig {
  id: string;
  url: string;
  secret: string;
  events: string[];
  maxRetries: number;
  retryInterval: number;
  backoffMultiplier: number;
  enabled: boolean;
  createdAt: number;
}

export interface WebhookLogItem {
  id: string;
  webhookId: string;
  event: string;
  contentId: string;
  payload: string;
  attempt: number;
  maxAttempts: number;
  statusCode?: number;
  response?: string;
  success: boolean;
  createdAt: number;
  nextRetryAt?: number;
}

export interface LoginRequest {
  username: string;
  password: string;
  role: UserRole;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface SubmitContentRequest {
  type: ContentType;
  content: string;
  source: string;
  bizId: string;
  callbackUrl?: string;
}

export interface ReviewRequest {
  status: 'PASSED' | 'REJECTED';
  violationTypes?: ViolationType[];
  remark?: string;
}

export interface BatchReviewRequest {
  ids: string[];
  status: 'PASSED' | 'REJECTED';
  violationTypes?: ViolationType[];
}

export interface PaginationParams {
  page?: number;
  pageSize?: number;
  status?: FinalStatus;
  type?: ContentType;
  source?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface StatsOverview {
  todaySubmitted: number;
  todayReviewed: number;
  pendingCount: number;
  passRate: number;
  yesterdaySubmitted: number;
  yesterdayReviewed: number;
}

export interface TrendPoint {
  date: string;
  submitted: number;
  passed: number;
  rejected: number;
  manualReviewed: number;
}

export interface ViolationDistribution {
  code: ViolationType;
  name: string;
  count: number;
  percentage: number;
}

export interface ReviewerStats {
  id: string;
  displayName: string;
  reviewedCount: number;
  avgReviewSeconds: number;
  passRate: number;
}
