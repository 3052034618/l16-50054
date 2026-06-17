import { Router } from 'express';
import { getAuthUser } from './auth.js';
import {
  getQueue,
  claimTask,
  releaseTask,
  releaseExpired,
  reviewContent,
  batchReview,
  getRecords,
} from '../services/ContentService.js';
import type { ReviewRequest, BatchReviewRequest, PaginationParams } from '../../shared/types.js';

const router = Router();

function authMiddleware(req: any, res: any, next: any) {
  const token = (req.headers['authorization'] || '').replace('Bearer ', '');
  const user = getAuthUser(token);
  if (!user) return res.status(401).json({ error: '未登录' });
  req.user = user;
  next();
}

router.use(authMiddleware);

router.get('/queue', (req: any, res) => {
  const params: PaginationParams & { reviewerId?: string } = {
    page: parseInt(req.query.page as string, 10) || 1,
    pageSize: parseInt(req.query.pageSize as string, 10) || 20,
    status: (req.query.status as any) || undefined,
    type: (req.query.type as any) || undefined,
    source: (req.query.source as any) || undefined,
    reviewerId: req.user.id,
  };
  const result = getQueue(params);
  res.json(result);
});

router.post('/release-expired', (req, res) => {
  const n = releaseExpired();
  res.json({ released: n });
});

router.post('/:id/claim', (req: any, res) => {
  const result = claimTask(req.params.id, req.user.id);
  if (!result.ok) return res.status(400).json({ error: result.message });
  res.json(result);
});

router.post('/:id/release', (req: any, res) => {
  releaseTask(req.params.id, req.user.id);
  res.json({ ok: true });
});

router.post('/:id', async (req: any, res) => {
  const body = req.body as ReviewRequest;
  if (!body.status || !['PASSED', 'REJECTED'].includes(body.status)) {
    return res.status(400).json({ error: 'status 参数错误' });
  }
  const result = await reviewContent(req.params.id, req.user.id, body);
  if (!result.ok) return res.status(400).json({ error: result.message });
  res.json(result);
});

router.post('/batch', async (req: any, res) => {
  const body = req.body as BatchReviewRequest;
  if (!body.ids || !body.status) {
    return res.status(400).json({ error: '参数不完整' });
  }
  const result = await batchReview(req.user.id, body);
  if (!result.ok) return res.status(400).json({ error: result.message, failedIds: result.failedIds });
  res.json(result);
});

router.get('/records', (req: any, res) => {
  const params: any = {
    page: parseInt(req.query.page as string, 10) || 1,
    pageSize: parseInt(req.query.pageSize as string, 10) || 20,
    status: (req.query.status as any) || undefined,
    type: (req.query.type as any) || undefined,
    source: (req.query.source as any) || undefined,
    bizId: (req.query.bizId as any) || undefined,
  };
  if (req.user.role === 'REVIEWER') {
    params.reviewerId = req.user.id;
  } else if (req.query.reviewerId) {
    params.reviewerId = req.query.reviewerId as string;
  }
  const result = getRecords(params);
  res.json(result);
});

export default router;
