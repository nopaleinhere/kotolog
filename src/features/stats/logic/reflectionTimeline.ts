import { formatString, STRINGS } from '../../../shared/locales';
import type {
  ImmersionLog,
  LanguageCode,
  MediaLibraryItem,
  WeeklyReflectionEntry,
} from '../../../shared/types/immersion';

const WEEK_KEY_PATTERN = /^\d{4}-W\d{2}$/;

export interface SaveWeeklyReflectionInput {
  id?: string;
  weekKey: string;
  language: LanguageCode;
  easierNow: string;
  nextWeekGoal: string;
}

export interface JourneyMilestoneItem {
  id: string;
  dateKey: string;
  title: string;
  description: string;
  accentColor: string;
}

export function getIsoWeekKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function formatWeekLabel(weekKey: string): string {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  if (!match) return weekKey;
  return formatString(STRINGS.stats.reflection.weekFormat, {
    week: Number(match[2]),
    year: match[1],
  });
}

export function sanitizeWeeklyReflections(raw: unknown): WeeklyReflectionEntry[] {
  if (!Array.isArray(raw)) return [];
  const items: WeeklyReflectionEntry[] = [];
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const obj = row as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id.trim() : null;
    const weekKey =
      typeof obj.weekKey === 'string' && WEEK_KEY_PATTERN.test(obj.weekKey)
        ? obj.weekKey
        : null;
    const easierNow = typeof obj.easierNow === 'string' ? obj.easierNow.trim() : '';
    const nextWeekGoal = typeof obj.nextWeekGoal === 'string' ? obj.nextWeekGoal.trim() : '';
    if (!id || !weekKey || (!easierNow && !nextWeekGoal)) continue;
    const language: LanguageCode =
      typeof obj.language === 'string' && obj.language.trim().length > 0
        ? (obj.language.trim() as LanguageCode)
        : 'ja';
    const createdAt =
      typeof obj.createdAt === 'string' && obj.createdAt.trim().length > 0
        ? obj.createdAt
        : new Date().toISOString();
    const updatedAt =
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim().length > 0
        ? obj.updatedAt
        : createdAt;
    items.push({ id, weekKey, language, easierNow, nextWeekGoal, createdAt, updatedAt });
  }
  return items.sort((a, b) => b.weekKey.localeCompare(a.weekKey) || b.updatedAt.localeCompare(a.updatedAt));
}

export function upsertWeeklyReflection(
  list: WeeklyReflectionEntry[],
  input: SaveWeeklyReflectionInput,
): WeeklyReflectionEntry[] {
  const easierNow = input.easierNow.trim();
  const nextWeekGoal = input.nextWeekGoal.trim();
  if (!easierNow && !nextWeekGoal) return list;

  const nowIso = new Date().toISOString();
  const safeWeek = WEEK_KEY_PATTERN.test(input.weekKey)
    ? input.weekKey
    : getIsoWeekKey(nowIso.slice(0, 10));

  const targetId = input.id;
  if (targetId && list.some((it) => it.id === targetId)) {
    return list
      .map((it) =>
        it.id === targetId
          ? {
              ...it,
              weekKey: safeWeek,
              language: input.language,
              easierNow,
              nextWeekGoal,
              updatedAt: nowIso,
            }
          : it,
      )
      .sort((a, b) => b.weekKey.localeCompare(a.weekKey) || b.updatedAt.localeCompare(a.updatedAt));
  }

  const created: WeeklyReflectionEntry = {
    id: `ref_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    weekKey: safeWeek,
    language: input.language,
    easierNow,
    nextWeekGoal,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return [created, ...list].sort(
    (a, b) => b.weekKey.localeCompare(a.weekKey) || b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function deleteWeeklyReflectionInList(
  list: WeeklyReflectionEntry[],
  id: string,
): WeeklyReflectionEntry[] {
  return list.filter((it) => it.id !== id);
}

const HOUR_MILESTONES: readonly { hours: number; title: string; color: string }[] = [
  { hours: 10, title: STRINGS.stats.milestones.hoursTitle10, color: '#38BDF8' },
  { hours: 50, title: STRINGS.stats.milestones.hoursTitle50, color: '#818CF8' },
  { hours: 100, title: STRINGS.stats.milestones.hoursTitle100, color: '#34D399' },
  { hours: 300, title: STRINGS.stats.milestones.hoursTitle300, color: '#F59E0B' },
  { hours: 600, title: STRINGS.stats.milestones.hoursTitle600, color: '#EC4899' },
  { hours: 1000, title: STRINGS.stats.milestones.hoursTitle1000, color: '#A855F7' },
];

export function buildJourneyTimeline(
  logs: ImmersionLog[],
  mediaLibrary: MediaLibraryItem[],
  longestStreak: number,
  language?: LanguageCode,
): JourneyMilestoneItem[] {
  const scopedLogs = (
    language ? logs.filter((l) => (l.language ?? 'ja') === language) : logs
  )
    .slice()
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.createdAt.localeCompare(b.createdAt));

  const milestones: JourneyMilestoneItem[] = [];

  if (scopedLogs.length > 0) {
    const first = scopedLogs[0];
    milestones.push({
      id: 'ms_first_session',
      dateKey: first.dateKey,
      title: STRINGS.stats.milestones.firstSessionTitle,
      description: STRINGS.stats.milestones.firstSessionDesc,
      accentColor: '#38BDF8',
    });
  }

  let runningMinutes = 0;
  let nextIdx = 0;
  for (const log of scopedLogs) {
    runningMinutes += log.durationMinutes;
    while (
      nextIdx < HOUR_MILESTONES.length &&
      runningMinutes >= HOUR_MILESTONES[nextIdx].hours * 60
    ) {
      const m = HOUR_MILESTONES[nextIdx];
      milestones.push({
        id: `ms_hours_${m.hours}`,
        dateKey: log.dateKey,
        title: m.title,
        description: formatString(STRINGS.stats.milestones.hoursDesc, { hours: m.hours }),
        accentColor: m.color,
      });
      nextIdx += 1;
    }
  }

  const completedSeries = mediaLibrary
    .filter((item) => item.status === 'completed' && (!language || item.language === language))
    .slice()
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  if (completedSeries.length > 0) {
    const firstDone = completedSeries[0];
    milestones.push({
      id: 'ms_first_series_done',
      dateKey: firstDone.updatedAt.slice(0, 10),
      title: STRINGS.stats.milestones.firstSeriesTitle,
      description: formatString(STRINGS.stats.milestones.firstSeriesDesc, {
        title: firstDone.title,
      }),
      accentColor: '#34D399',
    });
  }

  if (longestStreak >= 7) {
    milestones.push({
      id: 'ms_streak_7',
      dateKey: scopedLogs[scopedLogs.length - 1]?.dateKey ?? new Date().toISOString().slice(0, 10),
      title: STRINGS.stats.milestones.streak7Title,
      description: STRINGS.stats.milestones.streak7Desc,
      accentColor: '#F59E0B',
    });
  }
  if (longestStreak >= 30) {
    milestones.push({
      id: 'ms_streak_30',
      dateKey: scopedLogs[scopedLogs.length - 1]?.dateKey ?? new Date().toISOString().slice(0, 10),
      title: STRINGS.stats.milestones.streak30Title,
      description: STRINGS.stats.milestones.streak30Desc,
      accentColor: '#A855F7',
    });
  }

  return milestones.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}
