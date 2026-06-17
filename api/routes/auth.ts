import { Router } from 'express';
import { verifyUser, findUserByUsername, getUserById, listReviewers } from '../repositories/UserRepository.js';
import type { LoginRequest, LoginResponse } from '../../shared/types.js';

const router = Router();

const TOKEN_USER_MAP = new Map<string, string>();

function genToken(): string {
  return `tk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
}

export function getAuthUser(token?: string) {
  if (!token) return null;
  const userId = TOKEN_USER_MAP.get(token);
  if (!userId) return null;
  return getUserById(userId);
}

router.post('/login', (req, res) => {
  const body = req.body as LoginRequest;
  if (!body.username || !body.password || !body.role) {
    return res.status(400).json({ error: '参数不完整' });
  }
  const user = verifyUser(body.username, body.password, body.role);
  if (!user) {
    return res.status(401).json({ error: '用户名或密码错误，或角色不匹配' });
  }
  const token = genToken();
  TOKEN_USER_MAP.set(token, user.id);
  const resp: LoginResponse = { token, user };
  res.json(resp);
});

router.post('/logout', (req, res) => {
  const token = (req.headers['authorization'] || '').replace('Bearer ', '');
  if (token) TOKEN_USER_MAP.delete(token);
  res.json({ ok: true });
});

router.get('/me', (req, res) => {
  const token = (req.headers['authorization'] || '').replace('Bearer ', '');
  const user = getAuthUser(token);
  if (!user) return res.status(401).json({ error: '未登录' });
  res.json(user);
});

router.get('/reviewers', (req, res) => {
  const token = (req.headers['authorization'] || '').replace('Bearer ', '');
  const user = getAuthUser(token);
  if (!user) return res.status(401).json({ error: '未登录' });
  res.json(listReviewers());
});

export default router;
