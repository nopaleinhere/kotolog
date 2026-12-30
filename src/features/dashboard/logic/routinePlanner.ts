import { isValidLanguageCode } from '../../../shared/services/storageMigration';
import type {
  DailyRoutineItem,
  ImmersionCategory,
  LanguageCode,
  MediaType,
  RoutineSlot,
} from '../../../shared/types/immersion';

const VALID_SLOTS: readonly RoutineSlot[] = ['morning', 'afternoon', 'evening', 'night'];
const SLOT_ORDER: Record<RoutineSlot, number> = {
  morning: 0,
  afternoon: 1,
  evening: 2,
  night: 3,
};
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface CreateDailyRoutineInput {
  title: string;
  slot: RoutineSlot;
  durationMinutes: number;
  language: LanguageCode | 'all';
  category?: ImmersionCategory;
  media?: MediaType;
  autoLog?: boolean;
}

export function sanitizeDailyRoutines(raw: unknown): DailyRoutineItem[] {
  if (!Array.isArray(raw)) return [];
  const items: DailyRoutineItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id.trim() : null;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const durationMinutes =
      typeof obj.durationMinutes === 'number' &&
      Number.isFinite(obj.durationMinutes) &&
      obj.durationMinutes > 0
        ? Math.max(5, Math.min(240, Math.round(obj.durationMinutes)))
        : null;
    if (!id || !title || durationMinutes === null) continue;
    const slot: RoutineSlot = VALID_SLOTS.includes(obj.slot as RoutineSlot)
      ? (obj.slot as RoutineSlot)
      : 'morning';
    const language: LanguageCode | 'all' =
      obj.language === 'all' || isValidLanguageCode(obj.language) ? obj.language : 'all';
    const category: ImmersionCategory =
      typeof obj.category === 'string' && obj.category.trim().length > 0
        ? obj.category.trim()
        : 'listening_active';
    const media: MediaType =
      typeof obj.media === 'string' && obj.media.trim().length > 0 ? obj.media.trim() : 'podcast';
    const createdAt =
      typeof obj.createdAt === 'string' && obj.createdAt.trim().length > 0
        ? obj.createdAt
        : new Date().toISOString();
    const autoLog = obj.autoLog !== false;
    items.push({ id, title, slot, durationMinutes, language, category, media, autoLog, createdAt });
  }
  return items;
}

export function sanitizeCompletedRoutinesByDate(raw: unknown): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [k, val] of Object.entries(raw as Record<string, unknown>)) {
    if (DATE_KEY_PATTERN.test(k) && Array.isArray(val)) {
      result[k] = Array.from(
        new Set(val.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)),
      );
    }
  }
  return result;
}

export function createDailyRoutineItem(input: CreateDailyRoutineInput): DailyRoutineItem {
  const safeDuration = Math.max(5, Math.min(240, Math.round(input.durationMinutes || 15)));
  return {
    id: `rtn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: input.title.trim(),
    slot: VALID_SLOTS.includes(input.slot) ? input.slot : 'morning',
    durationMinutes: safeDuration,
    language: input.language,
    category: input.category ?? 'listening_active',
    media: input.media ?? 'podcast',
    autoLog: input.autoLog !== false,
    createdAt: new Date().toISOString(),
  };
}

export function deleteDailyRoutineItem(
  list: DailyRoutineItem[],
  id: string,
): DailyRoutineItem[] {
  return list.filter((item) => item.id !== id);
}

export function toggleRoutineAutoLogInList(
  list: DailyRoutineItem[],
  id: string,
): DailyRoutineItem[] {
  return list.map((item) =>
    item.id === id ? { ...item, autoLog: item.autoLog === false } : item,
  );
}

export function toggleRoutineCompletedInMap(
  map: Record<string, string[]>,
  dateKey: string,
  routineId: string,
): Record<string, string[]> {
  const existing = map[dateKey] ?? [];
  const next = existing.includes(routineId)
    ? existing.filter((id) => id !== routineId)
    : [...existing, routineId];
  return { ...map, [dateKey]: next };
}

export function getRoutinesForLanguage(
  list: DailyRoutineItem[],
  language: LanguageCode,
): DailyRoutineItem[] {
  return [...list]
    .filter((item) => item.language === 'all' || item.language === language)
    .sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot]);
}

export function getRoutineCompletionSummary(
  routines: DailyRoutineItem[],
  completedMap: Record<string, string[]>,
  dateKey: string,
): { completedCount: number; totalCount: number; percentage: number; completedIds: Set<string> } {
  const doneIds = new Set(completedMap[dateKey] ?? []);
  const totalCount = routines.length;
  const completedCount = routines.filter((r) => doneIds.has(r.id)).length;
  const percentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { completedCount, totalCount, percentage, completedIds: doneIds };
}
