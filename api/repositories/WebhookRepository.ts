import { getDb, persist } from '../db.js';
import type { WebhookConfig, WebhookLogItem } from '../../shared/types.js';

export function getWebhookConfig(): WebhookConfig | null {
  const list = [...getDb().webhookConfigs];
  list.sort((a, b) => b.createdAt - a.createdAt);
  return list[0] ? { ...list[0], events: [...list[0].events] } : null;
}

export function saveWebhookConfig(cfg: Omit<WebhookConfig, 'createdAt'>): void {
  const db = getDb();
  const existing = db.webhookConfigs.find(w => w.id === cfg.id);
  if (existing) {
    Object.assign(existing, cfg);
  } else {
    const now = Math.floor(Date.now() / 1000);
    db.webhookConfigs.push({ ...cfg, createdAt: now });
  }
  persist();
}

export function createWebhookLog(log: Omit<WebhookLogItem, 'id'>): void {
  const id = `wlog-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  getDb().webhookLogs.push({ ...log, id } as WebhookLogItem);
  persist();
}

export function updateWebhookLog(
  id: string,
  update: {
    attempt: number;
    statusCode?: number;
    response?: string;
    success: boolean;
    nextRetryAt?: number;
  }
): void {
  const log = getDb().webhookLogs.find(l => l.id === id);
  if (!log) return;
  Object.assign(log, update);
  persist();
}

export function getPendingRetries(now: number): (WebhookLogItem & { logId: string })[] {
  return getDb().webhookLogs
    .filter(l => !l.success && l.attempt < l.maxAttempts && (l.nextRetryAt || 0) <= now)
    .sort((a, b) => (a.nextRetryAt || 0) - (b.nextRetryAt || 0))
    .slice(0, 50)
    .map(l => ({ ...l, logId: l.id }));
}

export function getWebhookLogs(page: number = 1, pageSize: number = 50) {
  const items = [...getDb().webhookLogs].sort((a, b) => b.createdAt - a.createdAt);
  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize).map(l => ({ ...l })),
    total, page, pageSize,
  };
}

export function getWebhookLogById(id: string): WebhookLogItem | null {
  const l = getDb().webhookLogs.find(l => l.id === id);
  return l ? { ...l } : null;
}
