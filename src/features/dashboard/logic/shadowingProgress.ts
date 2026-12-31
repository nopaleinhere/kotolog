import { isValidLanguageCode } from '../../../shared/services/storageMigration';
import type { LanguageCode, ShadowingTakeItem } from '../../../shared/types/immersion';

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LEGACY_DATE_TAKE_PATTERN = /^Take\s+(?:\d{2}-\d{2}|\d{4}-\d{2}-\d{2})$/i;
const NUMBERED_TAKE_PATTERN = /^Take\s+(\d+)$/i;

export function normalizeShadowingTakeLabels(
  takes: readonly ShadowingTakeItem[],
): ShadowingTakeItem[] {
  const byLanguage = new Map<LanguageCode, ShadowingTakeItem[]>();
  for (const take of takes) {
    const group = byLanguage.get(take.language);
    if (group) {
      group.push(take);
    } else {
      byLanguage.set(take.language, [take]);
    }
  }

  const labelOverrides = new Map<string, string>();
  for (const group of byLanguage.values()) {
    const usedNumbers = new Set<number>();
    for (const take of group) {
      const match = take.label.trim().match(NUMBERED_TAKE_PATTERN);
      if (match) {
        const num = Number(match[1]);
        if (Number.isInteger(num) && num >= 1) {
          usedNumbers.add(num);
        }
      }
    }

    const sorted = group.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    for (const take of sorted) {
      if (!LEGACY_DATE_TAKE_PATTERN.test(take.label.trim())) continue;
      let nextNum = 1;
      while (usedNumbers.has(nextNum)) {
        nextNum += 1;
      }
      usedNumbers.add(nextNum);
      labelOverrides.set(take.id, `Take ${nextNum}`);
    }
  }

  if (labelOverrides.size === 0) return takes.slice();
  return takes.map((take) => {
    const nextLabel = labelOverrides.get(take.id);
    return nextLabel ? { ...take, label: nextLabel } : take;
  });
}

export interface CreateShadowingTakeInput {
  label: string;
  language: LanguageCode;
  durationSeconds: number;
  transcript?: string;
  dateKey: string;
  fileName?: string;
}

export function sanitizeShadowingTakes(raw: unknown): ShadowingTakeItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ShadowingTakeItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id.trim() : null;
    const fileName =
      typeof obj.fileName === 'string' && obj.fileName.trim().length > 0
        ? obj.fileName.trim()
        : null;
    if (!id || !fileName) continue;
    const label =
      typeof obj.label === 'string' && obj.label.trim().length > 0
        ? obj.label.trim()
        : fileName;
    const language: LanguageCode = isValidLanguageCode(obj.language) ? obj.language : 'ja';
    const durationSeconds =
      typeof obj.durationSeconds === 'number' &&
      Number.isFinite(obj.durationSeconds) &&
      obj.durationSeconds > 0
        ? Math.max(1, Math.round(obj.durationSeconds))
        : 1;
    const transcript =
      typeof obj.transcript === 'string' && obj.transcript.trim().length > 0
        ? obj.transcript.trim()
        : undefined;
    const createdAt =
      typeof obj.createdAt === 'string' && obj.createdAt.trim().length > 0
        ? obj.createdAt
        : new Date().toISOString();
    const dateKey =
      typeof obj.dateKey === 'string' && DATE_KEY_PATTERN.test(obj.dateKey)
        ? obj.dateKey
        : createdAt.slice(0, 10);

    items.push({
      id,
      fileName,
      label,
      language,
      durationSeconds,
      ...(transcript ? { transcript } : {}),
      dateKey,
      createdAt,
    });
  }
  return normalizeShadowingTakeLabels(items);
}

export function createShadowingTake(input: CreateShadowingTakeInput): ShadowingTakeItem {
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  const safeFile =
    input.fileName && /^fav_[a-zA-Z0-9_-]+\.wav$/.test(input.fileName)
      ? input.fileName
      : `fav_${stamp}_${rand}.wav`;
  return {
    id: `shd_${stamp}_${rand}`,
    fileName: safeFile,
    label: input.label.trim() || `Take ${input.dateKey}`,
    language: input.language,
    durationSeconds: Math.max(1, Math.round(input.durationSeconds || 1)),
    ...(input.transcript?.trim() ? { transcript: input.transcript.trim() } : {}),
    dateKey: input.dateKey,
    createdAt: new Date().toISOString(),
  };
}

export function deleteShadowingTakeInList(
  list: readonly ShadowingTakeItem[],
  id: string,
): ShadowingTakeItem[] {
  return list.filter((item) => item.id !== id);
}

export function getShadowingComparisonPair(
  takes: readonly ShadowingTakeItem[],
  language?: LanguageCode,
): { oldest: ShadowingTakeItem; latest: ShadowingTakeItem } | null {
  const scoped = takes
    .filter((t) => !language || t.language === language)
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (scoped.length < 2) return null;
  return {
    oldest: scoped[0],
    latest: scoped[scoped.length - 1],
  };
}
