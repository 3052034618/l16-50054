import type { ContentItem, ContentType, FinalStatus, ViolationType, PaginationParams, PaginatedResponse, ReviewRequest, BatchReviewRequest } from '../../shared/types.js';
import * as ContentRepo from '../repositories/ContentRepository.js';
import { performAutoReview } from './AutoReviewService.js';
import { triggerWebhook } from './WebhookService.js';
import { incrementDailyStats, getDateKey } from '../repositories/StatsRepository.js';

function genId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function submitContent(type: ContentType, content: string, source: string, bizId: string): Promise<ContentItem> {
  const id = genId('cnt');
  const now = Math.floor(Date.now() / 1000);

  ContentRepo.createContent(id, type, content, source, bizId, now);

  const autoReview = performAutoReview(type, content, id);

  ContentRepo.updateAutoReview(id, autoReview.result, autoReview.score, autoReview.violationTypes);

  let finalStatus: FinalStatus = 'PENDING';
  const manualFields: any = {};

  if (autoReview.result === 'PASSED') {
    finalStatus = 'PASSED';
    ContentRepo.setFinalStatus(id, finalStatus);
    incrementDailyStats({ auto_passed: true });
  } else if (autoReview.result === 'REJECTED') {
    finalStatus = 'REJECTED';
    ContentRepo.setFinalStatus(id, finalStatus);
    incrementDailyStats({ auto_rejected: true });
  } else {
    finalStatus = 'PENDING';
    incrementDailyStats({ auto_needs_review: true });
  }

  const item = ContentRepo.getContentById(id)!;

  if (autoReview.result !== 'NEEDS_REVIEW') {
    triggerWebhook({ ...item, finalStatus }).catch(err => console.error('[Webhook] Trigger failed:', err));
  }

  return item;
}

export function getContent(id: string): ContentItem | null {
  return ContentRepo.getContentById(id);
}

export function getQueue(params: PaginationParams & { reviewerId?: string }): PaginatedResponse<ContentItem> {
  return ContentRepo.getQueue(params);
}

export function getRecords(params: any): PaginatedResponse<ContentItem> {
  return ContentRepo.getRecords(params);
}

export function claimTask(id: string, userId: string): { ok: boolean; item?: ContentItem; message?: string } {
  const existing = ContentRepo.getContentById(id);
  if (!existing) return { ok: false, message: '内容不存在' };
  if (existing.finalStatus !== 'PENDING' && existing.finalStatus !== 'REVIEWING') {
    return { ok: false, message: '内容状态不可领取' };
  }
  if (existing.lockedBy && existing.lockedBy !== userId) {
    return { ok: false, message: '内容已被其他审核员领取' };
  }
  const ok = ContentRepo.claimItem(id, userId);
  if (!ok) return { ok: false, message: '领取失败，请刷新重试' };
  const item = ContentRepo.getContentById(id)!;
  return { ok: true, item };
}

export function releaseTask(id: string, userId: string): boolean {
  ContentRepo.releaseItem(id, userId);
  return true;
}

export function releaseExpired(): number {
  return ContentRepo.releaseExpiredLocks();
}

export async function reviewContent(id: string, reviewerId: string, req: ReviewRequest): Promise<{ ok: boolean; item?: ContentItem; message?: string }> {
  const existing = ContentRepo.getContentById(id);
  if (!existing) return { ok: false, message: '内容不存在' };
  if (existing.finalStatus === 'PASSED' || existing.finalStatus === 'REJECTED') {
    return { ok: false, message: '内容已处理完成' };
  }
  if (existing.lockedBy && existing.lockedBy !== reviewerId) {
    return { ok: false, message: '内容已被其他审核员锁定' };
  }
  if (req.status === 'REJECTED' && (!req.violationTypes || req.violationTypes.length === 0)) {
    return { ok: false, message: '拒绝内容必须选择违规类型' };
  }
  if (req.status === 'PASSED') {
    req.violationTypes = [];
  }

  const reviewSeconds = existing.lockedAt ? Math.max(1, Math.floor(Date.now() / 1000) - existing.lockedAt) : 1;

  ContentRepo.completeReview(id, reviewerId, req);

  const dateKey = getDateKey(Math.floor(Date.now() / 1000));
  if (req.status === 'PASSED') {
    incrementDailyStats({ manual_passed: true, review_seconds: reviewSeconds }, dateKey);
  } else {
    incrementDailyStats({ manual_rejected: true, review_seconds: reviewSeconds }, dateKey);
  }

  const item = ContentRepo.getContentById(id)!;

  triggerWebhook(item).catch(err => console.error('[Webhook] Trigger failed:', err));

  return { ok: true, item };
}

export async function batchReview(reviewerId: string, req: BatchReviewRequest): Promise<{ ok: boolean; successCount: number; failedIds: string[]; message?: string }> {
  if (!req.ids || req.ids.length === 0) {
    return { ok: false, successCount: 0, failedIds: [], message: '未选择任何内容' };
  }
  if (req.status === 'REJECTED' && (!req.violationTypes || req.violationTypes.length === 0)) {
    return { ok: false, successCount: 0, failedIds: req.ids, message: '拒绝内容必须选择违规类型' };
  }

  const validIds: string[] = [];
  const failedIds: string[] = [];
  const reviewReq: ReviewRequest = {
    status: req.status,
    violationTypes: req.status === 'PASSED' ? [] : req.violationTypes,
  };

  for (const id of req.ids) {
    const existing = ContentRepo.getContentById(id);
    if (
      !existing ||
      existing.finalStatus === 'PASSED' ||
      existing.finalStatus === 'REJECTED' ||
      (existing.lockedBy && existing.lockedBy !== reviewerId)
    ) {
      failedIds.push(id);
      continue;
    }
    validIds.push(id);
  }

  if (validIds.length === 0) {
    return { ok: false, successCount: 0, failedIds, message: '没有可处理的内容' };
  }

  const dateKey = getDateKey(Math.floor(Date.now() / 1000));
  ContentRepo.batchCompleteReview(validIds, reviewerId, reviewReq);

  for (const id of validIds) {
    const item = ContentRepo.getContentById(id)!;
    if (req.status === 'PASSED') {
      incrementDailyStats({ manual_passed: true, review_seconds: 3 }, dateKey);
    } else {
      incrementDailyStats({ manual_rejected: true, review_seconds: 3 }, dateKey);
    }
    triggerWebhook(item).catch(err => console.error('[Webhook] Trigger failed:', err));
  }

  return { ok: true, successCount: validIds.length, failedIds };
}

export function listSources(): string[] {
  return ContentRepo.getSources();
}

const SAMPLE_IMAGES = [
  'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800',
  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800',
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800',
  'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800',
  'https://images.unsplash.com/photo-1460353581641-37baddab0fa2?w=800',
  'https://example.com/product-img-001.jpg',
  'https://example.com/sexy-lingerie-2024.jpg',
  'https://example.com/weapon-collection.jpg',
  'https://example.com/nude-art.jpeg',
  'https://example.com/bloody-fight-scene.jpg',
];

const SAMPLE_TEXTS = [
  '今天天气真好，我们一起去公园散步吧！',
  '新品上市，限时五折优惠，点击链接立即购买 http://shop.example.com/buy?id=12345，扫码加微信领取优惠券',
  '这个电影的打斗场面真精彩，特效做得很棒',
  '【官方推广】点击链接扫码下单，前100名立减100元，vx：buy888',
  '加qq群123456一起玩游戏，每周还有福利抽奖活动',
  '你好，我是新来的用户，请多关照！',
  '今天学习了很多新知识，感觉收获很大',
  '购买毒品请私信我，价格优惠，质量保证',
  '那个人种就是垃圾，全都是废物',
  '欢迎来到赌场官网，注册即送彩金，下注赢大钱',
];

export async function seedMockData(count: number = 50): Promise<number> {
  const sources = ['shop-app', 'social-feed', 'comment-center', 'live-platform', 'upload-gateway'];
  const created = [];
  for (let i = 0; i < count; i++) {
    const isImage = Math.random() < 0.4;
    const type: ContentType = isImage ? 'image' : 'text';
    const pool = isImage ? SAMPLE_IMAGES : SAMPLE_TEXTS;
    const content = pool[Math.floor(Math.random() * pool.length)];
    const source = sources[Math.floor(Math.random() * sources.length)];
    const bizId = `biz-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      await submitContent(type, content, source, bizId);
      created.push(true);
    } catch (e) {}
    await new Promise(r => setTimeout(r, 5));
  }
  return created.length;
}
