import { getDb, persist } from '../db.js';
import type { User, UserRole } from '../../shared/types.js';

const PASSWORD_MAP: Record<string, string> = {
  'admin-001': 'admin123',
  'reviewer-001': '123456',
  'reviewer-002': '123456',
  'reviewer-003': '123456',
};

export function findUserByUsername(username: string): User | null {
  return getDb().users.find(u => u.username === username) || null;
}

export function verifyUser(username: string, password: string, role: UserRole): User | null {
  const user = getDb().users.find(u => u.username === username && u.role === role);
  if (!user) return null;
  const expectedPwd = PASSWORD_MAP[user.id];
  if (expectedPwd && expectedPwd !== password) return null;
  return { ...user };
}

export function getUserById(id: string): User | null {
  const u = getDb().users.find(u => u.id === id);
  return u ? { ...u } : null;
}

export function listReviewers(): User[] {
  return getDb().users.filter(u => u.role === 'REVIEWER').map(u => ({ ...u }));
}
