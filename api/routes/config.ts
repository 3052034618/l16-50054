import { Router } from 'express';
import { getAuthUser } from './auth.js';
import { getWebhookConfig, saveWebhookConfig, getWebhookLogs } from '../repositories/WebhookRepository.js';
import { sendWebhookTest, retryWebhookLog } from '../services/WebhookService.js';
import { getAllViolationTypes } from '../repositories/ViolationTypeRepository.js';
import type { WebhookConfig } from '../../shared/types.js';

const router = Router();

function adminAuth(req: any, res, next: any) {
  const token = (req.headers['authorization'] || '').replace('Bearer ', '');
  const user = getAuthUser(token);
  if (!user) return res.status(401).json({ error: '未登录' });
  if (user.role !== 'ADMIN') return res.status(403).json({ error: '仅管理员可访问' });
  req.user = user;
  next();
}

router.use(adminAuth);

router.get('/violation-types', (req, res) => {
  res.json(getAllViolationTypes());
});

router.get('/webhook', (req, res) => {
  const cfg = getWebhookConfig();
  res.json(cfg || null);
});

router.post('/webhook', (req, res) => {
  const body = req.body as any;
  if (!body.url || !body.secret) {
    return res.status(400).json({ error: 'URL 和 Secret 必填' });
  }
  const cfg: Omit<WebhookConfig, 'createdAt'> = {
    id: body.id || `wh-${Date.now()}`,
    url: body.url,
    secret: body.secret,
    events: body.events || ['content.passed', 'content.rejected', 'content.needs_review'],
    maxRetries: parseInt(body.maxRetries, 10) || 3,
    retryInterval: parseInt(body.retryInterval, 10) || 60,
    backoffMultiplier: parseFloat(body.backoffMultiplier) || 2.0,
    enabled: body.enabled !== false,
  };
  saveWebhookConfig(cfg);
  res.json({ ok: true, config: getWebhookConfig() });
});

router.post('/webhook/test', async (req, res) => {
  const { url, secret } = req.body as any;
  if (!url || !secret) return res.status(400).json({ error: 'URL 和 Secret 必填' });
  const result = await sendWebhookTest(url, secret);
  res.json({
    ok: result.ok,
    statusCode: result.statusCode,
    responseText: result.responseText,
  });
});

router.get('/webhook/logs', (req, res) => {
  const page = parseInt(req.query.page as string, 10) || 1;
  const pageSize = parseInt(req.query.pageSize as string, 10) || 50;
  res.json(getWebhookLogs(page, pageSize));
});

router.post('/webhook/retry/:logId', async (req, res) => {
  const ok = await retryWebhookLog(req.params.logId);
  res.json({ ok });
});

export default router;
