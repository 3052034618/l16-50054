import {
  getWebhookConfig,
  createWebhookLog,
  getPendingRetries,
  updateWebhookLog,
  getWebhookLogById,
} from '../repositories/WebhookRepository.js';
import type { ContentItem, WebhookConfig } from '../../shared/types.js';

const EVENT_MAP: Record<string, string> = {
  PASSED: 'content.passed',
  REJECTED: 'content.rejected',
  NEEDS_REVIEW: 'content.needs_review',
};

async function doHttpPost(url: string, secret: string, payload: any, timeoutMs: number = 5000): Promise<{ ok: boolean; statusCode: number; responseText: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Secret': secret,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    const text = await res.text();
    return { ok: res.ok, statusCode: res.status, responseText: text.slice(0, 500) };
  } catch (e: any) {
    clearTimeout(timer);
    return { ok: false, statusCode: 0, responseText: e.message || 'Network error' };
  }
}

export async function triggerWebhook(item: ContentItem, eventStatus?: string): Promise<void> {
  const cfg = getWebhookConfig();
  if (!cfg || !cfg.enabled) return;

  const status = eventStatus || item.finalStatus;
  const event = EVENT_MAP[status] || `content.${status.toLowerCase()}`;

  if (!cfg.events.includes(event) && !cfg.events.includes('*')) {
    return;
  }

  const payload = {
    event,
    timestamp: Math.floor(Date.now() / 1000),
    data: {
      id: item.id,
      type: item.type,
      content: item.type === 'image' ? undefined : item.content,
      contentUrl: item.type === 'image' ? item.content : undefined,
      source: item.source,
      bizId: item.bizId,
      submitTime: item.submitTime,
      finalStatus: item.finalStatus,
      autoResult: item.autoResult,
      autoScore: item.autoScore,
      autoViolationTypes: item.autoViolationTypes,
      finalViolationTypes: item.finalViolationTypes,
      reviewerId: item.reviewerId,
      reviewTime: item.reviewTime,
    },
  };

  const result = await doHttpPost(cfg.url, cfg.secret, payload);

  createWebhookLog({
    webhookId: cfg.id,
    event,
    contentId: item.id,
    payload: JSON.stringify(payload),
    attempt: 1,
    maxAttempts: cfg.maxRetries,
    statusCode: result.statusCode || undefined,
    response: result.responseText,
    success: result.ok,
    createdAt: Math.floor(Date.now() / 1000),
    nextRetryAt: !result.ok ? computeNextRetry(cfg, 1) : undefined,
  });
}

function computeNextRetry(cfg: WebhookConfig, attempt: number): number {
  const interval = cfg.retryInterval * Math.pow(cfg.backoffMultiplier, attempt - 1);
  return Math.floor(Date.now() / 1000) + interval;
}

export async function processPendingRetries(): Promise<number> {
  const cfg = getWebhookConfig();
  if (!cfg || !cfg.enabled) return 0;

  const now = Math.floor(Date.now() / 1000);
  const pending = getPendingRetries(now);
  let processed = 0;

  for (const log of pending) {
    let payload: any;
    try {
      payload = JSON.parse(log.payload);
    } catch {
      continue;
    }

    const result = await doHttpPost(cfg.url, cfg.secret, payload);
    const nextAttempt = log.attempt + 1;
    const hasMore = nextAttempt < log.maxAttempts;

    updateWebhookLog(log.id, {
      attempt: nextAttempt,
      statusCode: result.statusCode || undefined,
      response: result.responseText,
      success: result.ok,
      nextRetryAt: !result.ok && hasMore ? computeNextRetry(cfg, nextAttempt) : undefined,
    });
    processed++;
  }

  return processed;
}

export async function sendWebhookTest(url: string, secret: string): Promise<{ ok: boolean; statusCode: number; responseText: string }> {
  const payload = {
    event: 'content.test',
    timestamp: Math.floor(Date.now() / 1000),
    data: {
      message: 'This is a test webhook from Content Moderation System',
      testId: `test-${Date.now()}`,
    },
  };
  return doHttpPost(url, secret, payload);
}

export async function retryWebhookLog(logId: string): Promise<boolean> {
  const cfg = getWebhookConfig();
  if (!cfg || !cfg.enabled) return false;
  const log = getWebhookLogById(logId);
  if (!log) return false;

  let payload: any;
  try {
    payload = JSON.parse(log.payload);
  } catch {
    return false;
  }

  const result = await doHttpPost(cfg.url, cfg.secret, payload);
  const nextAttempt = log.attempt + 1;

  updateWebhookLog(log.id, {
    attempt: nextAttempt,
    statusCode: result.statusCode || undefined,
    response: result.responseText,
    success: result.ok,
    nextRetryAt: undefined,
  });

  return result.ok;
}

let retryTimer: NodeJS.Timeout | null = null;
export function startRetryScheduler(): void {
  if (retryTimer) return;
  retryTimer = setInterval(() => {
    processPendingRetries().catch(err => console.error('[WebhookRetry] Error:', err));
  }, 15000);
}

export function stopRetryScheduler(): void {
  if (retryTimer) {
    clearInterval(retryTimer);
    retryTimer = null;
  }
}
