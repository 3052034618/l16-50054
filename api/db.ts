import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  User,
  ContentItem,
  ViolationTypeItem,
  WebhookConfig,
  WebhookLogItem,
  ViolationType,
} from '../shared/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '..', '.data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

interface DbSchema {
  users: User[];
  contentItems: ContentItem[];
  violationTypes: ViolationTypeItem[];
  webhookConfigs: WebhookConfig[];
  webhookLogs: WebhookLogItem[];
  reviewStatsDaily: Record<string, {
    total_submitted: number;
    auto_passed: number;
    auto_rejected: number;
    auto_needs_review: number;
    manual_passed: number;
    manual_rejected: number;
    total_review_seconds: number;
    review_count: number;
  }>;
}

function defaultDb(): DbSchema {
  const now = Math.floor(Date.now() / 1000);
  return {
    users: [
      { id: 'admin-001', username: 'admin', role: 'ADMIN', displayName: '系统管理员', createdAt: now },
      { id: 'reviewer-001', username: 'reviewer1', role: 'REVIEWER', displayName: '审核员小张', createdAt: now },
      { id: 'reviewer-002', username: 'reviewer2', role: 'REVIEWER', displayName: '审核员小李', createdAt: now },
      { id: 'reviewer-003', username: 'reviewer3', role: 'REVIEWER', displayName: '审核员小王', createdAt: now },
    ],
    contentItems: [],
    violationTypes: [
      { code: 'PORNOGRAPHY', name: '色情', description: '包含色情、低俗内容', sortOrder: 1, enabled: true },
      { code: 'VIOLENCE', name: '暴力', description: '包含暴力、血腥内容', sortOrder: 2, enabled: true },
      { code: 'ADVERTISEMENT', name: '广告', description: '垃圾广告、营销信息', sortOrder: 3, enabled: true },
      { code: 'POLITICS', name: '政治敏感', description: '涉及政治敏感话题', sortOrder: 4, enabled: true },
      { code: 'GAMBLING', name: '赌博', description: '赌博相关内容', sortOrder: 5, enabled: true },
      { code: 'DRUGS', name: '毒品', description: '毒品相关内容', sortOrder: 6, enabled: true },
      { code: 'HATE_SPEECH', name: '仇恨言论', description: '歧视、仇恨言论', sortOrder: 7, enabled: true },
      { code: 'OTHER', name: '其他违规', description: '其他违规类型', sortOrder: 99, enabled: true },
    ],
    webhookConfigs: [
      {
        id: 'wh-001',
        url: 'https://example.com/webhook/moderation',
        secret: 'secret-key-12345',
        events: ['content.passed', 'content.rejected', 'content.needs_review'],
        maxRetries: 3,
        retryInterval: 60,
        backoffMultiplier: 2.0,
        enabled: true,
        createdAt: now,
      },
    ],
    webhookLogs: [],
    reviewStatsDaily: {},
  };
}

let memoryDb: DbSchema = loadDb();

function loadDb(): DbSchema {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(DB_FILE)) {
      const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      const def = defaultDb();
      return {
        users: data.users || def.users,
        contentItems: data.contentItems || def.contentItems,
        violationTypes: data.violationTypes || def.violationTypes,
        webhookConfigs: data.webhookConfigs || def.webhookConfigs,
        webhookLogs: data.webhookLogs || def.webhookLogs,
        reviewStatsDaily: data.reviewStatsDaily || def.reviewStatsDaily,
      };
    }
  } catch (e) {
    console.error('[DB] Load failed, using default', e);
  }
  return defaultDb();
}

let saveTimer: NodeJS.Timeout | null = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DB_FILE, JSON.stringify(memoryDb, null, 2), 'utf8');
    } catch (e) {
      console.error('[DB] Save failed', e);
    }
  }, 200);
}

export function getDb(): DbSchema {
  return memoryDb;
}

export function persist() {
  scheduleSave();
}

export { ViolationType };
