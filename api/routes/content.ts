import { Router } from 'express';
import { submitContent, getContent, seedMockData, listSources } from '../services/ContentService.js';
import type { SubmitContentRequest } from '../../shared/types.js';

const router = Router();

router.post('/submit', async (req, res) => {
  const body = req.body as SubmitContentRequest;
  if (!body.type || !body.content || !body.source || !body.bizId) {
    return res.status(400).json({ error: '参数不完整：type, content, source, bizId 必填' });
  }
  try {
    const item = await submitContent(body.type, body.content, body.source, body.bizId);
    res.json({
      id: item.id,
      finalStatus: item.finalStatus,
      autoResult: item.autoResult,
      autoScore: item.autoScore,
      autoViolationTypes: item.autoViolationTypes,
      message:
        item.finalStatus === 'PASSED'
          ? '审核通过'
          : item.finalStatus === 'REJECTED'
            ? '审核拒绝'
            : '进入人工审核队列',
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message || '处理失败' });
  }
});

router.get('/sources', (req, res) => {
  res.json(listSources());
});

router.get('/seed', async (req, res) => {
  const count = parseInt(req.query.count as string, 10) || 30;
  const n = await seedMockData(count);
  res.json({ created: n });
});

router.get('/:id', (req, res) => {
  const id = req.params.id;
  const item = getContent(id);
  if (!item) return res.status(404).json({ error: '内容不存在' });
  res.json(item);
});

export default router;
