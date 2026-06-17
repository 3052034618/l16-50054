import { getDb } from '../db.js';
import type { ViolationType, ViolationTypeItem } from '../../shared/types.js';

export function getAllViolationTypes(): ViolationTypeItem[] {
  return getDb().violationTypes.filter(v => v.enabled).sort((a, b) => a.sortOrder - b.sortOrder).map(v => ({ ...v }));
}

export function getViolationTypeMap(): Record<ViolationType, string> {
  const items = getAllViolationTypes();
  const map: Record<string, string> = {};
  for (const item of items) {
    map[item.code] = item.name;
  }
  return map as Record<ViolationType, string>;
}
