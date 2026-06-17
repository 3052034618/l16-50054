import { Router } from 'express';
import { getAuthUser } from './auth.js';
import {
  getOverviewStats,
  getTrendData,
  getViolationDistribution,
  getReviewerStats,
} from '../repositories/StatsRepository.js';

const router = Router();

router.use((req: any, res, next) => {
  const token = (req.headers['authorization'] || '').replace('Bearer ', '');
  const user = getAuthUser(token);
  if (!user) return res.status(401).json({ error: '未登录' });
  req.user = user;
  next();
});

router.get('/overview', (req, res) => {
  res.json(getOverviewStats());
});

router.get('/trend', (req, res) => {
  const days = parseInt(req.query.days as string, 10) || 7;
  res.json(getTrendData(days));
});

router.get('/violation-types', (req, res) => {
  res.json(getViolationDistribution());
});

router.get('/reviewers', (req: any, res) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: '仅管理员可查看' });
  }
  res.json(getReviewerStats());
});

export default router;
