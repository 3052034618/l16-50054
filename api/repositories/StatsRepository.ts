import { getDb, persist } from '../db.js';
import type { StatsOverview, TrendPoint, ViolationDistribution, ReviewerStats } from '../../shared/types.js';
import { getViolationTypeMap } from './ViolationTypeRepository.js';

type DailyStats = {
  total_submitted: number;
  auto_passed: number;
  auto_rejected: number;
  auto_needs_review: number;
  manual_passed: number;
  manual_rejected: number;
  total_review_seconds: number;
  review_count: number;
};

const EMPTY_DAILY: DailyStats = {
  total_submitted: 0, auto_passed: 0, auto_rejected: 0, auto_needs_review: 0,
  manual_passed: 0, manual_rejected: 0, total_review_seconds: 0, review_count: 0,
};

export function getDateKey(ts: number): string {
  const d = new Date(ts * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function incrementDailyStats(
  fields: {
    auto_passed?: boolean;
    auto_rejected?: boolean;
    auto_needs_review?: boolean;
    manual_passed?: boolean;
    manual_rejected?: boolean;
    review_seconds?: number;
  },
  date?: string
): void {
  const d = date || getDateKey(Math.floor(Date.now() / 1000));
  const stats = getDb().reviewStatsDaily;
  const existing: DailyStats = { ...(stats[d] || EMPTY_DAILY) };

  const totalSubmitted = fields.auto_passed || fields.auto_rejected || fields.auto_needs_review ? 1 : 0;

  existing.total_submitted += totalSubmitted;
  existing.auto_passed += fields.auto_passed ? 1 : 0;
  existing.auto_rejected += fields.auto_rejected ? 1 : 0;
  existing.auto_needs_review += fields.auto_needs_review ? 1 : 0;
  existing.manual_passed += fields.manual_passed ? 1 : 0;
  existing.manual_rejected += fields.manual_rejected ? 1 : 0;
  existing.total_review_seconds += fields.review_seconds || 0;
  existing.review_count += fields.review_seconds !== undefined ? 1 : 0;

  stats[d] = existing;
  persist();
}

export function getOverviewStats(): StatsOverview {
  const today = getDateKey(Math.floor(Date.now() / 1000));
  const yesterday = new Date(Date.now() - 86400000);
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

  const todayRow = getDb().reviewStatsDaily[today] || EMPTY_DAILY;
  const yesterdayRow = getDb().reviewStatsDaily[yesterdayKey] || EMPTY_DAILY;

  const pendingCount = getDb().contentItems.filter(
    c => c.finalStatus === 'PENDING' || c.finalStatus === 'REVIEWING'
  ).length;

  const todayReviewed = todayRow.manual_passed + todayRow.manual_rejected;
  const totalReviewed = todayRow.auto_passed + todayRow.auto_rejected + todayReviewed;
  const totalPassed = todayRow.auto_passed + todayRow.manual_passed;
  const passRate = totalReviewed > 0 ? Math.round((totalPassed / totalReviewed) * 10000) / 100 : 0;

  return {
    todaySubmitted: todayRow.total_submitted,
    todayReviewed,
    pendingCount,
    passRate,
    yesterdaySubmitted: yesterdayRow.total_submitted,
    yesterdayReviewed: yesterdayRow.manual_passed + yesterdayRow.manual_rejected,
  };
}

export function getTrendData(days: number = 7): TrendPoint[] {
  const results: TrendPoint[] = [];
  const now = new Date();
  const stats = getDb().reviewStatsDaily;

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const row = stats[dateKey] || EMPTY_DAILY;
    results.push({
      date: dateKey.slice(5),
      submitted: row.total_submitted,
      passed: row.auto_passed + row.manual_passed,
      rejected: row.auto_rejected + row.manual_rejected,
      manualReviewed: row.manual_passed + row.manual_rejected,
    });
  }
  return results;
}

export function getViolationDistribution(): ViolationDistribution[] {
  const map = getViolationTypeMap();
  const allCodes = Object.keys(map);
  const results: ViolationDistribution[] = [];
  let total = 0;
  const codeCounts: Record<string, number> = {};

  const items = getDb().contentItems.filter(c => c.finalStatus === 'REJECTED');
  const finalSet = new Set<string>();

  for (const code of allCodes) codeCounts[code] = 0;

  for (const item of items) {
    const types = (item.finalViolationTypes && item.finalViolationTypes.length > 0)
      ? item.finalViolationTypes
      : (item.autoViolationTypes || []);
    for (const t of types) {
      if (codeCounts[t] !== undefined) {
        codeCounts[t]++;
        total++;
        finalSet.add(`${item.id}-${t}`);
      }
    }
  }

  for (const code of allCodes) {
    results.push({
      code: code as any,
      name: (map as any)[code],
      count: codeCounts[code],
      percentage: total > 0 ? Math.round((codeCounts[code] / total) * 10000) / 100 : 0,
    });
  }

  return results.sort((a, b) => b.count - a.count);
}

export function getReviewerStats(): ReviewerStats[] {
  const reviewers = getDb().users.filter(u => u.role === 'REVIEWER');
  const items = getDb().contentItems;
  return reviewers.map(r => {
    const mine = items.filter(i => i.reviewerId === r.id);
    const reviewedCount = mine.length;
    const passedCount = mine.filter(i => i.finalStatus === 'PASSED').length;
    let totalSeconds = 0;
    let countWithTime = 0;
    for (const i of mine) {
      if (i.lockedAt && i.reviewTime) {
        totalSeconds += i.reviewTime - i.lockedAt;
        countWithTime++;
      }
    }
    return {
      id: r.id,
      displayName: r.displayName,
      reviewedCount,
      avgReviewSeconds: countWithTime > 0 ? Math.round(totalSeconds / countWithTime) : 0,
      passRate: reviewedCount > 0 ? Math.round((passedCount / reviewedCount) * 10000) / 100 : 0,
    };
  }).sort((a, b) => b.reviewedCount - a.reviewedCount);
}
