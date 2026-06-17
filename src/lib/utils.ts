import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { ViolationType, FinalStatus, AutoReviewResult, ContentType } from '../../shared/types.js';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTime(ts?: number): string {
  if (!ts) return '-';
  const d = new Date(ts * 1000);
  return d.toLocaleString('zh-CN', { hour12: false });
}

export function formatRelative(ts?: number): string {
  if (!ts) return '-';
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60) return `${diff}秒前`;
  if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;
  return `${Math.floor(diff / 86400)}天前`;
}

export const VIOLATION_COLORS: Record<ViolationType, string> = {
  PORNOGRAPHY: 'bg-pink-100 text-pink-700 border-pink-200',
  VIOLENCE: 'bg-red-100 text-red-700 border-red-200',
  ADVERTISEMENT: 'bg-amber-100 text-amber-700 border-amber-200',
  POLITICS: 'bg-purple-100 text-purple-700 border-purple-200',
  GAMBLING: 'bg-orange-100 text-orange-700 border-orange-200',
  DRUGS: 'bg-rose-100 text-rose-700 border-rose-200',
  HATE_SPEECH: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  OTHER: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const STATUS_COLORS: Record<FinalStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-700 border-amber-200',
  REVIEWING: 'bg-blue-100 text-blue-700 border-blue-200',
  PASSED: 'bg-green-100 text-green-700 border-green-200',
  REJECTED: 'bg-red-100 text-red-700 border-red-200',
};

export const STATUS_LABELS: Record<FinalStatus, string> = {
  PENDING: '待审核',
  REVIEWING: '审核中',
  PASSED: '通过',
  REJECTED: '拒绝',
};

export const AUTO_RESULT_LABELS: Record<AutoReviewResult, string> = {
  PASSED: '自动通过',
  REJECTED: '自动拒绝',
  NEEDS_REVIEW: '需人工复核',
};

export const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  image: '图片',
  text: '文本',
};

export function truncateText(str: string, max = 100): string {
  if (!str) return '';
  return str.length > max ? str.slice(0, max) + '…' : str;
}

export function scoreColor(score?: number): string {
  if (score === undefined) return 'text-slate-500';
  if (score < 30) return 'text-green-600';
  if (score < 70) return 'text-amber-600';
  return 'text-red-600';
}
