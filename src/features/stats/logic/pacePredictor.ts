import type {
  CustomGoalItem,
  ImmersionLog,
  LanguageCode,
  PaceGoalsConfig,
} from '../../../shared/types/immersion';

export const DEFAULT_PACE_GOALS: PaceGoalsConfig = {
  weeklyTargetMinutes: 420, // 7 hours / week
  monthlyTargetMinutes: 1800, // 30 hours / month
  customGoals: [],
};

export interface PeriodProgress {
  currentMinutes: number;
  targetMinutes: number;
  remainingMinutes: number;
  percent: number;
  periodStartKey: string;
}

export type PacePredictionStatus = 'completed' | 'on_track' | 'behind' | 'no_pace';

export interface PacePrediction {
  remainingMinutes: number;
  estimatedDays: number | null;
  estimatedDateKey: string | null;
  status: PacePredictionStatus;
  requiredDailyMinutesForDeadline: number | null;
  daysUntilDeadline: number | null;
}

export interface EvaluatedCustomGoal {
  goal: CustomGoalItem;
  currentMinutes: number;
  percent: number;
  avgDailyMinutes: number;
  prediction: PacePrediction;
}

function parseDateKeyToUtc(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map((part) => Number(part));
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function formatUtcToDateKey(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKeyToUtc(dateKey);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUtcToDateKey(dt);
}

export function diffDaysBetweenKeys(fromKey: string, toKey: string): number {
  const from = parseDateKeyToUtc(fromKey).getTime();
  const to = parseDateKeyToUtc(toKey).getTime();
  return Math.round((to - from) / 86400000);
}

/**
 * Returns the Monday date key (YYYY-MM-DD) for the week containing `todayKey`.
 */
export function getWeekStartDateKey(todayKey: string): string {
  const dt = parseDateKeyToUtc(todayKey);
  const dow = dt.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const diffFromMonday = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + diffFromMonday);
  return formatUtcToDateKey(dt);
}

export function getMonthStartDateKey(todayKey: string): string {
  const [y, m] = todayKey.split('-');
  return `${y}-${m}-01`;
}

function matchLogLanguage(log: ImmersionLog, language?: LanguageCode | 'all'): boolean {
  if (!language || language === 'all') return true;
  return (log.language ?? 'ja') === language;
}

export function getWeeklyProgress(
  logs: readonly ImmersionLog[],
  todayKey: string,
  weeklyTargetMinutes: number,
  language?: LanguageCode | 'all',
): PeriodProgress {
  const weekStart = getWeekStartDateKey(todayKey);
  const target = Math.max(1, Math.round(weeklyTargetMinutes));
  const currentMinutes = logs.reduce((sum, log) => {
    if (!matchLogLanguage(log, language)) return sum;
    if (log.dateKey >= weekStart && log.dateKey <= todayKey) {
      return sum + log.durationMinutes;
    }
    return sum;
  }, 0);
  const remainingMinutes = Math.max(0, target - currentMinutes);
  const percent = Math.min(100, Math.round((currentMinutes / target) * 100));
  return {
    currentMinutes,
    targetMinutes: target,
    remainingMinutes,
    percent,
    periodStartKey: weekStart,
  };
}

export function getMonthlyProgress(
  logs: readonly ImmersionLog[],
  todayKey: string,
  monthlyTargetMinutes: number,
  language?: LanguageCode | 'all',
): PeriodProgress {
  const monthPrefix = todayKey.slice(0, 7);
  const target = Math.max(1, Math.round(monthlyTargetMinutes));
  const currentMinutes = logs.reduce((sum, log) => {
    if (!matchLogLanguage(log, language)) return sum;
    if (log.dateKey.startsWith(monthPrefix) && log.dateKey <= todayKey) {
      return sum + log.durationMinutes;
    }
    return sum;
  }, 0);
  const remainingMinutes = Math.max(0, target - currentMinutes);
  const percent = Math.min(100, Math.round((currentMinutes / target) * 100));
  return {
    currentMinutes,
    targetMinutes: target,
    remainingMinutes,
    percent,
    periodStartKey: `${monthPrefix}-01`,
  };
}

export function getRollingAverageDailyMinutes(
  logs: readonly ImmersionLog[],
  todayKey: string,
  days = 14,
  language?: LanguageCode | 'all',
): number {
  const windowDays = Math.max(1, Math.round(days));
  const startKey = addDaysToDateKey(todayKey, -(windowDays - 1));
  const total = logs.reduce((sum, log) => {
    if (!matchLogLanguage(log, language)) return sum;
    if (log.dateKey >= startKey && log.dateKey <= todayKey) {
      return sum + log.durationMinutes;
    }
    return sum;
  }, 0);
  return Math.round(total / windowDays);
}

export function predictGoalCompletion(
  currentMinutes: number,
  targetMinutes: number,
  avgDailyMinutes: number,
  todayKey: string,
  deadlineDateKey?: string,
): PacePrediction {
  const target = Math.max(1, Math.round(targetMinutes));
  const current = Math.max(0, Math.round(currentMinutes));
  const remainingMinutes = Math.max(0, target - current);

  const hasDeadline =
    typeof deadlineDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(deadlineDateKey);
  const daysUntilDeadline = hasDeadline
    ? diffDaysBetweenKeys(todayKey, deadlineDateKey)
    : null;
  const requiredDailyMinutesForDeadline =
    hasDeadline && remainingMinutes > 0
      ? Math.ceil(remainingMinutes / Math.max(1, daysUntilDeadline ?? 1))
      : null;

  if (remainingMinutes === 0) {
    return {
      remainingMinutes: 0,
      estimatedDays: 0,
      estimatedDateKey: todayKey,
      status: 'completed',
      requiredDailyMinutesForDeadline: 0,
      daysUntilDeadline,
    };
  }

  if (avgDailyMinutes <= 0) {
    return {
      remainingMinutes,
      estimatedDays: null,
      estimatedDateKey: null,
      status: 'no_pace',
      requiredDailyMinutesForDeadline,
      daysUntilDeadline,
    };
  }

  const estimatedDays = Math.ceil(remainingMinutes / avgDailyMinutes);
  const estimatedDateKey = addDaysToDateKey(todayKey, estimatedDays);

  let status: PacePredictionStatus = 'on_track';
  if (hasDeadline && deadlineDateKey) {
    status = estimatedDateKey <= deadlineDateKey ? 'on_track' : 'behind';
  }

  return {
    remainingMinutes,
    estimatedDays,
    estimatedDateKey,
    status,
    requiredDailyMinutesForDeadline,
    daysUntilDeadline,
  };
}

export function evaluateCustomGoal(
  goal: CustomGoalItem,
  logs: readonly ImmersionLog[],
  todayKey: string,
): EvaluatedCustomGoal {
  const currentMinutes = logs.reduce((sum, log) => {
    if (!matchLogLanguage(log, goal.language)) return sum;
    return sum + log.durationMinutes;
  }, 0);
  const target = Math.max(1, Math.round(goal.targetMinutes));
  const percent = Math.min(100, Math.round((currentMinutes / target) * 100));
  const avgDailyMinutes = getRollingAverageDailyMinutes(logs, todayKey, 14, goal.language);
  const prediction = predictGoalCompletion(
    currentMinutes,
    target,
    avgDailyMinutes,
    todayKey,
    goal.deadlineDateKey,
  );
  return {
    goal,
    currentMinutes,
    percent,
    avgDailyMinutes,
    prediction,
  };
}

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function formatShortDateId(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map((part) => Number(part));
  if (!y || !m || !d) return dateKey;
  const monthLabel = MONTH_SHORT_ID[(m - 1) % 12] ?? '';
  return `${d} ${monthLabel} ${y}`;
}

export function sanitizePaceGoals(raw: unknown): PaceGoalsConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PACE_GOALS, customGoals: [] };
  }
  const obj = raw as Partial<PaceGoalsConfig>;
  const weeklyTargetMinutes =
    typeof obj.weeklyTargetMinutes === 'number' &&
    Number.isFinite(obj.weeklyTargetMinutes) &&
    obj.weeklyTargetMinutes >= 30
      ? Math.round(obj.weeklyTargetMinutes)
      : DEFAULT_PACE_GOALS.weeklyTargetMinutes;
  const monthlyTargetMinutes =
    typeof obj.monthlyTargetMinutes === 'number' &&
    Number.isFinite(obj.monthlyTargetMinutes) &&
    obj.monthlyTargetMinutes >= 60
      ? Math.round(obj.monthlyTargetMinutes)
      : DEFAULT_PACE_GOALS.monthlyTargetMinutes;

  const customGoals: CustomGoalItem[] = [];
  if (Array.isArray(obj.customGoals)) {
    for (const entry of obj.customGoals) {
      if (!entry || typeof entry !== 'object') continue;
      const g = entry as Partial<CustomGoalItem>;
      const id = typeof g.id === 'string' && g.id.trim().length > 0 ? g.id.trim() : null;
      const title = typeof g.title === 'string' && g.title.trim().length > 0 ? g.title.trim() : null;
      const targetMinutes =
        typeof g.targetMinutes === 'number' &&
        Number.isFinite(g.targetMinutes) &&
        g.targetMinutes >= 1
          ? Math.round(g.targetMinutes)
          : null;
      if (!id || !title || targetMinutes === null) continue;
      const validLangs = new Set(['all', 'ja', 'en', 'ko', 'zh', 'es', 'de', 'fr', 'ar']);
      const language =
        typeof g.language === 'string' && validLangs.has(g.language)
          ? (g.language as LanguageCode | 'all')
          : 'all';
      const deadlineDateKey =
        typeof g.deadlineDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.deadlineDateKey)
          ? g.deadlineDateKey
          : undefined;
      const createdAt =
        typeof g.createdAt === 'string' && g.createdAt.trim().length > 0
          ? g.createdAt
          : new Date().toISOString();
      customGoals.push({
        id,
        title,
        targetMinutes,
        language,
        ...(deadlineDateKey ? { deadlineDateKey } : {}),
        createdAt,
      });
    }
  }

  return {
    weeklyTargetMinutes,
    monthlyTargetMinutes,
    customGoals,
  };
}
