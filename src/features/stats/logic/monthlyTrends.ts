import { getActiveLocale, STRINGS } from '../../../shared/locales';
import { getShortMonthName } from '../../../shared/services/dateUtils';
import type { ImmersionLog, LanguageCode } from '../../../shared/types/immersion';

export interface MonthMetrics {
  monthKey: string; // YYYY-MM
  label: string;    // e.g. Des
  fullLabel: string; // e.g. Des 2026
  totalMinutes: number;
  sessionCount: number;
  activeDays: number;
  avgDailyMinutes: number;
  avgComprehension: number | null; // 1.0 - 5.0
}

export interface MonthlyDelta {
  deltaPercent: number | null; // null when previous === 0 and current > 0
  direction: 'up' | 'down' | 'flat';
  label: string;
}

export interface MonthlyComparisonSummary {
  current: MonthMetrics;
  previous: MonthMetrics;
  totalMinutesDelta: MonthlyDelta;
  avgDailyDelta: MonthlyDelta;
  sessionCountDelta: MonthlyDelta;
  comprehensionDelta: {
    diff: number | null;
    direction: 'up' | 'down' | 'flat';
    label: string;
  };
  series: MonthMetrics[];
  maxMinutes: number;
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || 2026;
  const monthIdx = (Number(mStr) || 1) - 1;
  const d = new Date(Date.UTC(year, monthIdx + deltaMonths, 1));
  const ny = d.getUTCFullYear();
  const nm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${ny}-${nm}`;
}

export function formatMonthShort(monthKey: string): string {
  const [, mStr] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  return getShortMonthName(idx);
}

export function formatMonthFull(monthKey: string): string {
  const [yStr] = monthKey.split('-');
  const monthLabel = formatMonthShort(monthKey);
  if (getActiveLocale() === 'ja') {
    return `${yStr || ''}年${monthLabel}`.trim();
  }
  return `${monthLabel} ${yStr || ''}`.trim();
}

export function getDaysInMonth(monthKey: string): number {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || 2026;
  const month = Number(mStr) || 1;
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function computeDelta(current: number, previous: number): MonthlyDelta {
  if (current === previous) {
    return { deltaPercent: 0, direction: 'flat', label: '0%' };
  }
  if (previous <= 0) {
    return { deltaPercent: null, direction: 'up', label: STRINGS.stats.trends.newBadge };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct > 0) return { deltaPercent: pct, direction: 'up', label: `+${pct}%` };
  if (pct < 0) return { deltaPercent: pct, direction: 'down', label: `${pct}%` };
  return { deltaPercent: 0, direction: 'flat', label: '0%' };
}

export function computeMonthMetrics(
  logs: ImmersionLog[],
  monthKey: string,
  daysElapsedInMonth?: number,
): MonthMetrics {
  const matching = logs.filter((l) => l.dateKey.startsWith(monthKey));
  const totalMinutes = matching.reduce((sum, l) => sum + l.durationMinutes, 0);
  const sessionCount = matching.length;
  const activeDays = new Set(matching.map((l) => l.dateKey)).size;
  const divisor = Math.max(1, daysElapsedInMonth ?? getDaysInMonth(monthKey));
  const avgDailyMinutes = Math.round(totalMinutes / divisor);

  const compLogs = matching.filter(
    (l): l is ImmersionLog & { comprehension: number } =>
      typeof l.comprehension === 'number' && l.comprehension >= 1 && l.comprehension <= 5,
  );
  const avgComprehension =
    compLogs.length > 0
      ? Math.round(
          (compLogs.reduce((sum, l) => sum + l.comprehension, 0) / compLogs.length) * 10,
        ) / 10
      : null;

  return {
    monthKey,
    label: formatMonthShort(monthKey),
    fullLabel: formatMonthFull(monthKey),
    totalMinutes,
    sessionCount,
    activeDays,
    avgDailyMinutes,
    avgComprehension,
  };
}

export function buildMonthlyComparison(
  logs: ImmersionLog[],
  todayKey: string,
  monthsWindow: 6 | 12 = 6,
  language?: LanguageCode,
): MonthlyComparisonSummary {
  const scoped = language
    ? logs.filter((l) => (l.language ?? 'ja') === language)
    : logs;

  const currentMonthKey = getMonthKey(todayKey);
  const previousMonthKey = shiftMonthKey(currentMonthKey, -1);
  const dayOfMonth = Math.max(1, Number(todayKey.slice(8, 10)) || 1);

  const current = computeMonthMetrics(scoped, currentMonthKey, dayOfMonth);
  const previous = computeMonthMetrics(scoped, previousMonthKey);

  const series: MonthMetrics[] = [];
  for (let i = monthsWindow - 1; i >= 0; i--) {
    const mk = shiftMonthKey(currentMonthKey, -i);
    series.push(
      i === 0 ? current : computeMonthMetrics(scoped, mk),
    );
  }
  const maxMinutes = Math.max(60, ...series.map((s) => s.totalMinutes));

  let compDiff: number | null = null;
  let compDir: 'up' | 'down' | 'flat' = 'flat';
  let compLabel = '—';
  if (current.avgComprehension !== null && previous.avgComprehension !== null) {
    compDiff = Math.round((current.avgComprehension - previous.avgComprehension) * 10) / 10;
    if (compDiff > 0) {
      compDir = 'up';
      compLabel = `+${compDiff.toFixed(1)}`;
    } else if (compDiff < 0) {
      compDir = 'down';
      compLabel = `${compDiff.toFixed(1)}`;
    } else {
      compDir = 'flat';
      compLabel = '0.0';
    }
  }

  return {
    current,
    previous,
    totalMinutesDelta: computeDelta(current.totalMinutes, previous.totalMinutes),
    avgDailyDelta: computeDelta(current.avgDailyMinutes, previous.avgDailyMinutes),
    sessionCountDelta: computeDelta(current.sessionCount, previous.sessionCount),
    comprehensionDelta: {
      diff: compDiff,
      direction: compDir,
      label: compLabel,
    },
    series,
    maxMinutes,
  };
}
