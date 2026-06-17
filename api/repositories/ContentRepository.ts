import { getDb, persist } from '../db.js';
import type {
  ContentItem,
  FinalStatus,
  ContentType,
  PaginationParams,
  PaginatedResponse,
  AutoReviewResult,
  ViolationType,
  ReviewRequest,
} from '../../shared/types.js';

export function createContent(
  id: string,
  type: ContentType,
  content: string,
  source: string,
  bizId: string,
  submitTime: number
): void {
  const item: ContentItem = {
    id, type, content, source, bizId, submitTime,
    finalStatus: 'PENDING',
  };
  getDb().contentItems.push(item);
  persist();
}

export function updateAutoReview(
  id: string,
  result: AutoReviewResult,
  score: number,
  violationTypes: ViolationType[]
): void {
  const item = getDb().contentItems.find(c => c.id === id);
  if (!item) return;
  item.autoResult = result;
  item.autoScore = score;
  item.autoViolationTypes = violationTypes.length > 0 ? violationTypes : undefined;
  persist();
}

export function setFinalStatus(id: string, status: FinalStatus): void {
  const item = getDb().contentItems.find(c => c.id === id);
  if (!item) return;
  item.finalStatus = status;
  persist();
}

export function completeReview(id: string, reviewerId: string, req: ReviewRequest): void {
  const item = getDb().contentItems.find(c => c.id === id);
  if (!item) return;
  const now = Math.floor(Date.now() / 1000);
  item.finalStatus = req.status;
  item.finalViolationTypes = req.violationTypes?.length ? req.violationTypes : undefined;
  item.reviewerId = reviewerId;
  item.reviewTime = now;
  item.lockedBy = undefined;
  item.lockedAt = undefined;
  item.remark = req.remark;
  persist();
}

export function batchCompleteReview(ids: string[], reviewerId: string, req: ReviewRequest): void {
  const now = Math.floor(Date.now() / 1000);
  const db = getDb();
  for (const id of ids) {
    const item = db.contentItems.find(c => c.id === id);
    if (!item) continue;
    item.finalStatus = req.status;
    item.finalViolationTypes = req.violationTypes?.length ? req.violationTypes : undefined;
    item.reviewerId = reviewerId;
    item.reviewTime = now;
    item.lockedBy = undefined;
    item.lockedAt = undefined;
  }
  persist();
}

export function claimItem(id: string, userId: string): boolean {
  const item = getDb().contentItems.find(c => c.id === id);
  if (!item) return false;
  if (item.finalStatus !== 'PENDING' && item.finalStatus !== 'REVIEWING') return false;
  if (item.lockedBy && item.lockedBy !== userId) return false;
  const now = Math.floor(Date.now() / 1000);
  item.lockedBy = userId;
  item.lockedAt = now;
  item.finalStatus = 'REVIEWING';
  persist();
  return true;
}

export function releaseItem(id: string, userId: string): void {
  const item = getDb().contentItems.find(c => c.id === id);
  if (!item || item.lockedBy !== userId) return;
  item.lockedBy = undefined;
  item.lockedAt = undefined;
  item.finalStatus = 'PENDING';
  persist();
}

export function releaseExpiredLocks(maxAgeSeconds: number = 300): number {
  const cutoff = Math.floor(Date.now() / 1000) - maxAgeSeconds;
  let count = 0;
  const db = getDb();
  for (const item of db.contentItems) {
    if (item.lockedAt && item.lockedAt < cutoff && item.finalStatus === 'REVIEWING') {
      item.lockedBy = undefined;
      item.lockedAt = undefined;
      item.finalStatus = 'PENDING';
      count++;
    }
  }
  if (count > 0) persist();
  return count;
}

export function getContentById(id: string): ContentItem | null {
  const item = getDb().contentItems.find(c => c.id === id);
  return item ? { ...item } : null;
}

export function getQueue(params: PaginationParams & { reviewerId?: string }): PaginatedResponse<ContentItem> {
  const page = params.page || 1;
  const pageSize = params.pageSize || 20;

  let items = [...getDb().contentItems];

  if (params.status) {
    items = items.filter(i => i.finalStatus === params.status);
  } else {
    items = items.filter(i => i.finalStatus === 'PENDING' || i.finalStatus === 'REVIEWING');
  }
  if (params.type) items = items.filter(i => i.type === params.type);
  if (params.source) items = items.filter(i => i.source === params.source);
  if (params.reviewerId) {
    items = items.filter(i => !i.lockedBy || i.lockedBy === params.reviewerId);
  }

  items.sort((a, b) => {
    const aMine = a.lockedBy === params.reviewerId ? 0 : 1;
    const bMine = b.lockedBy === params.reviewerId ? 0 : 1;
    if (aMine !== bMine) return aMine - bMine;
    return a.submitTime - b.submitTime;
  });

  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize).map(i => ({ ...i })),
    total, page, pageSize,
  };
}

export function getRecords(
  params: PaginationParams & { reviewerId?: string; bizId?: string; from?: number; to?: number }
): PaginatedResponse<ContentItem> {
  const page = params.page || 1;
  const pageSize = params.pageSize || 20;

  let items = [...getDb().contentItems];
  if (params.status) items = items.filter(i => i.finalStatus === params.status);
  if (params.type) items = items.filter(i => i.type === params.type);
  if (params.source) items = items.filter(i => i.source === params.source);
  if (params.reviewerId) items = items.filter(i => i.reviewerId === params.reviewerId);
  if (params.bizId) items = items.filter(i => i.bizId.includes(params.bizId!));
  if (params.from) items = items.filter(i => i.submitTime >= params.from!);
  if (params.to) items = items.filter(i => i.submitTime <= params.to!);

  items.sort((a, b) => b.submitTime - a.submitTime);

  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize).map(i => ({ ...i })),
    total, page, pageSize,
  };
}

export function countByStatus(status?: FinalStatus): number {
  const items = getDb().contentItems;
  if (status) return items.filter(i => i.finalStatus === status).length;
  return items.length;
}

export function getSources(): string[] {
  const s = new Set<string>();
  for (const item of getDb().contentItems) s.add(item.source);
  return Array.from(s).sort();
}
