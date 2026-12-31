import {
  CATEGORIES,
  DEFAULT_LANGUAGE,
  LANGUAGE_MAP,
  LANGUAGES,
  MEDIA_MAP,
  MEDIA_TYPES,
  REFOLD_MILESTONES,
} from '../constants/immersion';
import type {
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
  MediaType,
  Milestone,
  StreakProtectionConfig,
  StreakProtectionKind,
} from '../types/immersion';

import { getActiveLocale, STRINGS } from '../locales';
import {
  formatDuration,
  formatLongDuration,
  formatLogClockTime,
  formatReadableDate,
  formatTimer,
  getLocalDateKey,
  getRelativeDayLabel,
  getShortMonthName,
  getShortWeekdayName,
  shiftDateKey,
  SHORT_WEEKDAYS,
} from './dateUtils';
export {
  formatDuration,
  formatLongDuration,
  formatLogClockTime,
  formatReadableDate,
  formatTimer,
  getLocalDateKey,
  shiftDateKey,
  SHORT_WEEKDAYS,
};

export function getLogLanguage(log: ImmersionLog): LanguageCode {
  if (log.language && Object.prototype.hasOwnProperty.call(LANGUAGE_MAP, log.language)) {
    return log.language;
  }
  return DEFAULT_LANGUAGE;
}

export function filterLogsByLanguage(
  logs: readonly ImmersionLog[],
  language: LanguageCode,
): ImmersionLog[] {
  return logs.filter((log) => getLogLanguage(log) === language);
}

/**
 * Returns the verified Live Timer duration (in minutes) eligible for
 * Achievement and Streak calculations.
 *
 * - `quick_log` entries always return `0`.
 * - Entries with explicit `verifiedLiveMinutes` are clamped to `[0, durationMinutes]`.
 * - Legacy pre-v1.7.0 logs (`source === undefined`) fall back to `durationMinutes`
 *   so existing user streaks/achievements remain intact.
 */
export function getVerifiedLiveMinutes(log: ImmersionLog): number {
  if (log.source === 'quick_log') return 0;
  const safeDuration = Math.max(0, Math.round(log.durationMinutes));
  if (typeof log.verifiedLiveMinutes === 'number' && Number.isFinite(log.verifiedLiveMinutes)) {
    return Math.min(safeDuration, Math.max(0, Math.round(log.verifiedLiveMinutes)));
  }
  return safeDuration;
}

export function getTotalMinutes(logs: readonly ImmersionLog[]): number {
  return logs.reduce((acc, log) => acc + log.durationMinutes, 0);
}

export function getTodayMinutes(logs: readonly ImmersionLog[], todayKey: string): number {
  return logs
    .filter((log) => log.dateKey === todayKey)
    .reduce((acc, log) => acc + log.durationMinutes, 0);
}

export function getDateProtection(
  dateKey: string,
  protection?: StreakProtectionConfig,
): StreakProtectionKind | null {
  if (!protection) return null;
  if (protection.frozenDateKeys.includes(dateKey)) return 'freeze';
  const [y, m, d] = dateKey.split('-').map(Number);
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) return null;
  const weekday = new Date(y, m - 1, d).getDay();
  if (protection.restWeekdays.includes(weekday)) return 'rest';
  return null;
}

export function getMonthlyFreezeUsage(
  todayKey: string,
  protection?: StreakProtectionConfig,
): { used: number; quota: number; remaining: number } {
  const quota = Math.max(1, protection?.monthlyFreezeQuota ?? 2);
  const monthPrefix = todayKey.slice(0, 7);
  const used = (protection?.frozenDateKeys ?? []).filter((k) => k.startsWith(monthPrefix)).length;
  return {
    used,
    quota,
    remaining: Math.max(0, quota - used),
  };
}

export function getCurrentStreak(
  logs: readonly ImmersionLog[],
  todayKey: string,
  protection?: StreakProtectionConfig,
): number {
  const activeDays = new Set<string>();
  for (const log of logs) {
    if (getVerifiedLiveMinutes(log) > 0) {
      activeDays.add(log.dateKey);
    }
  }
  if (activeDays.size === 0) return 0;

  let cursor = activeDays.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  if (!activeDays.has(cursor) && !getDateProtection(cursor, protection)) return 0;

  let streak = 0;
  let guard = 0;
  while (guard < 3650) {
    guard += 1;
    if (activeDays.has(cursor)) {
      streak += 1;
      cursor = shiftDateKey(cursor, -1);
    } else if (getDateProtection(cursor, protection)) {
      // Protected day bridges the streak without resetting it
      cursor = shiftDateKey(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export interface CategoryBreakdownItem {
  category: ImmersionCategory;
  label: string;
  color: string;
  minutes: number;
  sessions: number;
  percentage: number;
}

export function getCategoryBreakdown(logs: readonly ImmersionLog[]): CategoryBreakdownItem[] {
  const totals = new Map<ImmersionCategory, number>();
  const counts = new Map<ImmersionCategory, number>();

  for (const log of logs) {
    totals.set(log.category, (totals.get(log.category) ?? 0) + log.durationMinutes);
    counts.set(log.category, (counts.get(log.category) ?? 0) + 1);
  }

  let grandTotal = 0;
  for (const mins of totals.values()) {
    grandTotal += mins;
  }

  return CATEGORIES.map((cat) => {
    const minutes = totals.get(cat.id) ?? 0;
    const percentage = grandTotal > 0 ? Math.round((minutes / grandTotal) * 100) : 0;
    return {
      category: cat.id,
      label: cat.label,
      color: cat.color,
      minutes,
      sessions: counts.get(cat.id) ?? 0,
      percentage,
    };
  });
}

export interface LanguageBreakdownItem {
  language: LanguageCode;
  label: string;
  flag: string;
  nativeLabel: string;
  color: string;
  softBg: string;
  minutes: number;
  sessions: number;
  percentage: number;
}

export function getLanguageBreakdown(logs: readonly ImmersionLog[]): LanguageBreakdownItem[] {
  const totals = new Map<LanguageCode, number>();
  const counts = new Map<LanguageCode, number>();

  for (const log of logs) {
    const lang = getLogLanguage(log);
    totals.set(lang, (totals.get(lang) ?? 0) + log.durationMinutes);
    counts.set(lang, (counts.get(lang) ?? 0) + 1);
  }

  let grandTotal = 0;
  for (const mins of totals.values()) {
    grandTotal += mins;
  }

  return LANGUAGES.map((lang) => {
    const minutes = totals.get(lang.id) ?? 0;
    return {
      language: lang.id,
      label: lang.label,
      flag: lang.flag,
      nativeLabel: lang.nativeLabel,
      color: lang.color,
      softBg: lang.softBg,
      minutes,
      sessions: counts.get(lang.id) ?? 0,
      percentage: grandTotal > 0 ? Math.round((minutes / grandTotal) * 100) : 0,
    };
  })
    .filter((item) => item.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

export interface DailySummaryItem {
  dateKey: string;
  shortLabel: string;
  minutes: number;
}

// SHORT_WEEKDAYS imported from ./dateUtils

export function getLast7DaysSummary(
  logs: readonly ImmersionLog[],
  todayKey: string,
): DailySummaryItem[] {
  const dayTotals = new Map<string, number>();
  for (const log of logs) {
    dayTotals.set(log.dateKey, (dayTotals.get(log.dateKey) ?? 0) + log.durationMinutes);
  }

  const result: DailySummaryItem[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateKey = shiftDateKey(todayKey, offset);
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
    result.push({
      dateKey,
      shortLabel: offset === 0 ? getRelativeDayLabel('today') : getShortWeekdayName(dt.getDay()),
      minutes: dayTotals.get(dateKey) ?? 0,
    });
  }
  return result;
}

export interface MilestoneProgress {
  next: Milestone;
  currentHours: number;
  percentage: number;
  completedCount: number;
}

export function getNextMilestone(totalMinutes: number): MilestoneProgress {
  const currentHours = Number((totalMinutes / 60).toFixed(1));
  let completedCount = 0;
  for (const m of REFOLD_MILESTONES) {
    if (totalMinutes >= m.hours * 60) {
      completedCount += 1;
    }
  }

  const next =
    REFOLD_MILESTONES.find((m) => totalMinutes < m.hours * 60) ??
    REFOLD_MILESTONES[REFOLD_MILESTONES.length - 1];
  const percentage = Math.min(100, Math.round((totalMinutes / (next.hours * 60)) * 100));

  return {
    next,
    currentHours,
    percentage,
    completedCount,
  };
}

export interface GroupedDayLogs {
  dateKey: string;
  totalMinutes: number;
  items: ImmersionLog[];
}

export function groupLogsByDate(logs: readonly ImmersionLog[]): GroupedDayLogs[] {
  const map = new Map<string, ImmersionLog[]>();
  for (const log of logs) {
    const list = map.get(log.dateKey) ?? [];
    list.push(log);
    map.set(log.dateKey, list);
  }

  return Array.from(map.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([dateKey, items]) => ({
      dateKey,
      totalMinutes: items.reduce((sum, item) => sum + item.durationMinutes, 0),
      items,
    }));
}

export interface MediaBreakdownItem {
  media: MediaType;
  label: string;
  minutes: number;
  sessions: number;
  percentage: number;
}

export function getMediaBreakdown(logs: readonly ImmersionLog[]): MediaBreakdownItem[] {
  const totals = new Map<MediaType, number>();
  const counts = new Map<MediaType, number>();

  for (const log of logs) {
    totals.set(log.media, (totals.get(log.media) ?? 0) + log.durationMinutes);
    counts.set(log.media, (counts.get(log.media) ?? 0) + 1);
  }

  let grandTotal = 0;
  for (const mins of totals.values()) {
    grandTotal += mins;
  }

  return MEDIA_TYPES.map((m) => {
    const minutes = totals.get(m.id) ?? 0;
    return {
      media: m.id,
      label: m.label,
      minutes,
      sessions: counts.get(m.id) ?? 0,
      percentage: grandTotal > 0 ? Math.round((minutes / grandTotal) * 100) : 0,
    };
  })
    .filter((item) => item.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

export interface HabitHeatmapCell {
  dateKey: string;
  dayNumber: number;
  minutes: number;
  /** 0 = inactive, 1 = <50% goal, 2 = 50-99% goal, 3 = >=100% goal */
  level: 0 | 1 | 2 | 3;
  isToday: boolean;
  protection?: StreakProtectionKind | null;
}

export interface HabitStats {
  currentStreak: number;
  longestStreak: number;
  loggedToday: boolean;
  todayProtection: StreakProtectionKind | null;
  freezesUsedThisMonth: number;
  freezesRemainingThisMonth: number;
  totalActiveDays: number;
  activeDays7d: number;
  goalHitDays7d: number;
  totalMinutes7d: number;
  avgMinutes7d: number;
  activeDays30d: number;
  goalHitDays30d: number;
  consistencyRate30d: number;
  goalHitRate30d: number;
  avgMinutes30d: number;
  avgSessionMinutes: number;
  bestDayDateKey: string | null;
  bestDayMinutes: number;
  bestWeekdayLabel: string | null;
  bestWeekdayAvgMinutes: number;
  heatmap28d: HabitHeatmapCell[];
}

const FULL_WEEKDAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;

export function getLongestStreak(
  logs: readonly ImmersionLog[],
  protection?: StreakProtectionConfig,
): number {
  const activeDays = new Set<string>();
  for (const log of logs) {
    if (getVerifiedLiveMinutes(log) > 0) {
      activeDays.add(log.dateKey);
    }
  }
  if (activeDays.size === 0) return 0;

  const sorted = Array.from(activeDays).sort();
  let best = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    let cursor = shiftDateKey(sorted[i - 1], 1);
    let bridged = true;
    while (cursor < sorted[i]) {
      if (!getDateProtection(cursor, protection)) {
        bridged = false;
        break;
      }
      cursor = shiftDateKey(cursor, 1);
    }
    if (bridged) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

export function getHabitStats(
  logs: readonly ImmersionLog[],
  todayKey: string,
  dailyGoalMinutes: number,
  protection?: StreakProtectionConfig,
): HabitStats {
  const dayTotals = new Map<string, number>();
  let totalVerified = 0;
  let verifiedSessionCount = 0;
  for (const log of logs) {
    const verified = getVerifiedLiveMinutes(log);
    if (verified > 0) {
      dayTotals.set(log.dateKey, (dayTotals.get(log.dateKey) ?? 0) + verified);
      totalVerified += verified;
      verifiedSessionCount += 1;
    }
  }

  const currentStreak = getCurrentStreak(logs, todayKey, protection);
  const longestStreak = getLongestStreak(logs, protection);
  const loggedToday = (dayTotals.get(todayKey) ?? 0) > 0;
  const todayProtection = getDateProtection(todayKey, protection);
  const freezeUsage = getMonthlyFreezeUsage(todayKey, protection);
  const totalActiveDays = dayTotals.size;

  let activeDays7d = 0;
  let goalHitDays7d = 0;
  let totalMinutes7d = 0;
  for (let offset = -6; offset <= 0; offset += 1) {
    const key = shiftDateKey(todayKey, offset);
    const mins = dayTotals.get(key) ?? 0;
    totalMinutes7d += mins;
    if (mins > 0) activeDays7d += 1;
    if (mins >= dailyGoalMinutes) goalHitDays7d += 1;
  }

  let activeDays30d = 0;
  let goalHitDays30d = 0;
  let totalMinutes30d = 0;
  for (let offset = -29; offset <= 0; offset += 1) {
    const key = shiftDateKey(todayKey, offset);
    const mins = dayTotals.get(key) ?? 0;
    totalMinutes30d += mins;
    if (mins > 0) activeDays30d += 1;
    if (mins >= dailyGoalMinutes) goalHitDays30d += 1;
  }

  const heatmap28d: HabitHeatmapCell[] = [];
  for (let offset = -27; offset <= 0; offset += 1) {
    const dateKey = shiftDateKey(todayKey, offset);
    const mins = dayTotals.get(dateKey) ?? 0;
    const dayNumber = Number(dateKey.split('-')[2] ?? '1');
    let level: 0 | 1 | 2 | 3 = 0;
    if (mins >= dailyGoalMinutes) {
      level = 3;
    } else if (mins >= dailyGoalMinutes * 0.5) {
      level = 2;
    } else if (mins > 0) {
      level = 1;
    }
    heatmap28d.push({
      dateKey,
      dayNumber,
      minutes: mins,
      level,
      isToday: offset === 0,
      protection: getDateProtection(dateKey, protection),
    });
  }

  let bestDayDateKey: string | null = null;
  let bestDayMinutes = 0;
  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];

  for (const [dateKey, mins] of dayTotals.entries()) {
    if (mins > bestDayMinutes) {
      bestDayMinutes = mins;
      bestDayDateKey = dateKey;
    }
    const [y, m, d] = dateKey.split('-').map(Number);
    const wd = new Date(y, (m ?? 1) - 1, d ?? 1).getDay();
    weekdayTotals[wd] += mins;
    weekdayCounts[wd] += 1;
  }

  let bestWeekdayLabel: string | null = null;
  let bestWeekdayAvgMinutes = 0;
  for (let wd = 0; wd < 7; wd += 1) {
    if (weekdayCounts[wd] > 0) {
      const avg = Math.round(weekdayTotals[wd] / weekdayCounts[wd]);
      if (avg > bestWeekdayAvgMinutes) {
        bestWeekdayAvgMinutes = avg;
        bestWeekdayLabel = FULL_WEEKDAYS[wd];
      }
    }
  }

  const avgSessionMinutes =
    verifiedSessionCount > 0 ? Math.round(totalVerified / verifiedSessionCount) : 0;

  return {
    currentStreak,
    longestStreak,
    loggedToday,
    todayProtection,
    freezesUsedThisMonth: freezeUsage.used,
    freezesRemainingThisMonth: freezeUsage.remaining,
    totalActiveDays,
    activeDays7d,
    goalHitDays7d,
    totalMinutes7d,
    avgMinutes7d: Math.round(totalMinutes7d / 7),
    activeDays30d,
    goalHitDays30d,
    consistencyRate30d: Math.round((activeDays30d / 30) * 100),
    goalHitRate30d: Math.round((goalHitDays30d / 30) * 100),
    avgMinutes30d: Math.round(totalMinutes30d / 30),
    avgSessionMinutes,
    bestDayDateKey,
    bestDayMinutes,
    bestWeekdayLabel,
    bestWeekdayAvgMinutes,
    heatmap28d,
  };
}

export interface ComprehensionTrendPoint {
  dateKey: string;
  shortLabel: string;
  avgPercent: number;
  sessions: number;
  color: string;
}

export interface ComprehensionMediaStat {
  media: MediaType;
  label: string;
  avgPercent: number;
  sessions: number;
  color: string;
}

export interface ComprehensionPulseSummary {
  ratedSessions: number;
  avgPercent: number;
  deltaPercent: number | null;
  recentTrend: ComprehensionTrendPoint[];
  byMedia: ComprehensionMediaStat[];
}

function getComprehensionColor(avgPercent: number): string {
  if (avgPercent >= 90) return '#34D399';
  if (avgPercent >= 70) return '#38BDF8';
  if (avgPercent >= 50) return '#FBBF24';
  if (avgPercent >= 30) return '#FB923C';
  return '#F87171';
}

export function getComprehensionPulse(
  logs: readonly ImmersionLog[],
  language?: LanguageCode,
): ComprehensionPulseSummary {
  const filtered = language ? filterLogsByLanguage(logs, language) : logs;
  const rated = filtered
    .filter(
      (log) =>
        typeof log.comprehension === 'number' &&
        Number.isFinite(log.comprehension) &&
        log.comprehension >= 1 &&
        log.comprehension <= 5,
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  if (rated.length === 0) {
    return {
      ratedSessions: 0,
      avgPercent: 0,
      deltaPercent: null,
      recentTrend: [],
      byMedia: [],
    };
  }

  const totalScore = rated.reduce((sum, log) => sum + (log.comprehension ?? 0), 0);
  const avgPercent = Math.round((totalScore / rated.length) * 20);

  let deltaPercent: number | null = null;
  if (rated.length >= 2) {
    const mid = Math.floor(rated.length / 2);
    const earlier = rated.slice(0, mid);
    const recent = rated.slice(mid);
    const earlierAvg =
      (earlier.reduce((sum, log) => sum + (log.comprehension ?? 0), 0) / earlier.length) * 20;
    const recentAvg =
      (recent.reduce((sum, log) => sum + (log.comprehension ?? 0), 0) / recent.length) * 20;
    deltaPercent = Math.round(recentAvg - earlierAvg);
  }

  const dayMap = new Map<string, { sum: number; count: number }>();
  for (const log of rated) {
    const entry = dayMap.get(log.dateKey) ?? { sum: 0, count: 0 };
    entry.sum += log.comprehension ?? 0;
    entry.count += 1;
    dayMap.set(log.dateKey, entry);
  }

  const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const recentTrend: ComprehensionTrendPoint[] = Array.from(dayMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-8)
    .map(([dateKey, agg]) => {
      const avgPct = Math.round((agg.sum / agg.count) * 20);
      const [, m, d] = dateKey.split('-');
      const mLabel = MONTH_SHORT_ID[Math.max(0, Math.min(11, Number(m ?? 1) - 1))];
      return {
        dateKey,
        shortLabel: `${Number(d ?? 1)} ${mLabel}`,
        avgPercent: avgPct,
        sessions: agg.count,
        color: getComprehensionColor(avgPct),
      };
    });

  const mediaMap = new Map<MediaType, { sum: number; count: number }>();
  for (const log of rated) {
    const entry = mediaMap.get(log.media) ?? { sum: 0, count: 0 };
    entry.sum += log.comprehension ?? 0;
    entry.count += 1;
    mediaMap.set(log.media, entry);
  }

  const byMedia: ComprehensionMediaStat[] = Array.from(mediaMap.entries())
    .map(([media, agg]) => {
      const avgPct = Math.round((agg.sum / agg.count) * 20);
      return {
        media,
        label: MEDIA_MAP[media]?.label ?? media,
        avgPercent: avgPct,
        sessions: agg.count,
        color: getComprehensionColor(avgPct),
      };
    })
    .sort((a, b) => b.sessions - a.sessions || b.avgPercent - a.avgPercent)
    .slice(0, 4);

  return {
    ratedSessions: rated.length,
    avgPercent,
    deltaPercent,
    recentTrend,
    byMedia,
  };
}

export interface AnnualHeatmapCell {
  dateKey: string;
  minutes: number;
  sessions: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  readableDate: string;
  protection?: StreakProtectionKind | null;
}

export interface AnnualHeatmapSummary {
  weeks: (AnnualHeatmapCell | null)[][];
  activeDays: number;
  goalHitDays: number;
  protectedDays: number;
  totalMinutes: number;
  totalDays: number;
}

export function getAnnualHeatmap(
  logs: readonly ImmersionLog[],
  todayKey: string,
  dailyGoalMinutes: number,
  language?: LanguageCode,
  streakProtection?: StreakProtectionConfig,
): AnnualHeatmapSummary {
  const safeGoal = Math.max(1, dailyGoalMinutes);
  const filtered = language ? filterLogsByLanguage(logs, language) : logs;
  const totals = new Map<string, { minutes: number; sessions: number }>();

  for (const log of filtered) {
    const entry = totals.get(log.dateKey) ?? { minutes: 0, sessions: 0 };
    entry.minutes += log.durationMinutes;
    entry.sessions += 1;
    totals.set(log.dateKey, entry);
  }

  const totalDays = 365;
  const days: AnnualHeatmapCell[] = [];
  let activeDays = 0;
  let goalHitDays = 0;
  let protectedDays = 0;
  let totalMinutes = 0;

  for (let offset = -(totalDays - 1); offset <= 0; offset += 1) {
    const dateKey = shiftDateKey(todayKey, offset);
    const agg = totals.get(dateKey);
    const minutes = agg?.minutes ?? 0;
    const sessions = agg?.sessions ?? 0;
    const protection = getDateProtection(dateKey, streakProtection);
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (minutes > 0) {
      activeDays += 1;
      totalMinutes += minutes;
      const ratio = minutes / safeGoal;
      if (ratio >= 1) {
        level = 4;
        goalHitDays += 1;
      } else if (ratio >= 0.66) {
        level = 3;
      } else if (ratio >= 0.33) {
        level = 2;
      } else {
        level = 1;
      }
    } else if (protection) {
      protectedDays += 1;
    }

    days.push({
      dateKey,
      minutes,
      sessions,
      level,
      isToday: dateKey === todayKey,
      readableDate: formatReadableDate(dateKey, todayKey),
      protection,
    });
  }

  const weeks: (AnnualHeatmapCell | null)[][] = [];
  let currentWeek: (AnnualHeatmapCell | null)[] = [];
  const firstDateParts = days[0].dateKey.split('-').map(Number);
  const firstDate = new Date(firstDateParts[0], (firstDateParts[1] ?? 1) - 1, firstDateParts[2] ?? 1);
  const leadingPad = firstDate.getDay();
  for (let p = 0; p < leadingPad; p += 1) {
    currentWeek.push(null);
  }

  for (const cell of days) {
    currentWeek.push(cell);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) {
      currentWeek.push(null);
    }
    weeks.push(currentWeek);
  }

  return {
    weeks,
    activeDays,
    goalHitDays,
    protectedDays,
    totalMinutes,
    totalDays,
  };
}

export type WrappedPeriod = 'weekly' | 'monthly';

export interface WrappedSummary {
  period: WrappedPeriod;
  periodLabel: string;
  dateRangeLabel: string;
  totalMinutes: number;
  totalSessions: number;
  activeDays: number;
  avgDailyMinutes: number;
  currentStreak: number;
  topLanguageLabel: string;
  topLanguageColor: string;
  topMediaLabel: string;
  topCategoryLabel: string;
}

export function getWrappedSummary(
  logs: readonly ImmersionLog[],
  todayKey: string,
  dailyGoalMinutes: number,
  period: WrappedPeriod,
): WrappedSummary {
  const daysCount = period === 'weekly' ? 7 : 30;
  const startKey = shiftDateKey(todayKey, -(daysCount - 1));
  const inWindow = logs.filter((log) => log.dateKey >= startKey && log.dateKey <= todayKey);

  const daySet = new Set<string>();
  const langTotals = new Map<LanguageCode, number>();
  const mediaTotals = new Map<MediaType, number>();
  const categoryTotals = new Map<ImmersionCategory, number>();
  let totalMinutes = 0;

  for (const log of inWindow) {
    totalMinutes += log.durationMinutes;
    daySet.add(log.dateKey);
    const lang = getLogLanguage(log);
    langTotals.set(lang, (langTotals.get(lang) ?? 0) + log.durationMinutes);
    mediaTotals.set(log.media, (mediaTotals.get(log.media) ?? 0) + log.durationMinutes);
    categoryTotals.set(log.category, (categoryTotals.get(log.category) ?? 0) + log.durationMinutes);
  }

  let topLang: LanguageCode | null = null;
  let topLangMins = -1;
  for (const [lang, mins] of langTotals.entries()) {
    if (mins > topLangMins) {
      topLang = lang;
      topLangMins = mins;
    }
  }

  let topMedia: MediaType | null = null;
  let topMediaMins = -1;
  for (const [media, mins] of mediaTotals.entries()) {
    if (mins > topMediaMins) {
      topMedia = media;
      topMediaMins = mins;
    }
  }

  let topCategory: ImmersionCategory | null = null;
  let topCategoryMins = -1;
  for (const [cat, mins] of categoryTotals.entries()) {
    if (mins > topCategoryMins) {
      topCategory = cat;
      topCategoryMins = mins;
    }
  }

  const habit = getHabitStats(logs, todayKey, dailyGoalMinutes);
  const startParts = startKey.split('-');
  const endParts = todayKey.split('-');
  const sDay = Number(startParts[2] ?? 1);
  const sMonth = getShortMonthName(Math.max(0, Math.min(11, Number(startParts[1] ?? 1) - 1)));
  const eDay = Number(endParts[2] ?? 1);
  const eMonth = getShortMonthName(Math.max(0, Math.min(11, Number(endParts[1] ?? 1) - 1)));
  const eYear = endParts[0] ?? '';
  const dateRangeLabel =
    getActiveLocale() === 'ja'
      ? `${sMonth}${sDay}日〜${eMonth}${eDay}日 (${eYear}年)`
      : `${sDay} ${sMonth} – ${eDay} ${eMonth} ${eYear}`.trim();

  const langMeta = topLang ? LANGUAGE_MAP[topLang] : undefined;
  const mediaMeta = topMedia ? MEDIA_MAP[topMedia] : undefined;
  const catMeta = topCategory ? CATEGORIES.find((c) => c.id === topCategory) : undefined;

  return {
    period,
    periodLabel:
      period === 'weekly'
        ? STRINGS.stats.wrapped.weeklyPeriodPill
        : STRINGS.stats.wrapped.monthlyPeriodPill,
    dateRangeLabel,
    totalMinutes,
    totalSessions: inWindow.length,
    activeDays: daySet.size,
    avgDailyMinutes: Math.round(totalMinutes / daysCount),
    currentStreak: habit.currentStreak,
    topLanguageLabel: langMeta?.label ?? '-',
    topLanguageColor: langMeta?.color ?? '#38BDF8',
    topMediaLabel: mediaMeta?.label ?? '-',
    topCategoryLabel: catMeta?.label ?? '-',
  };
}

export interface AvailableWrappedRecap {
  period: WrappedPeriod;
  summary: WrappedSummary;
}

/**
 * Weekly wrapped is relevant on Sunday (end of week) and Monday (start of next week).
 */
export function isWeeklyWrappedWindow(dateKey: string): boolean {
  const parts = dateKey.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return false;
  const day = new Date(y, m - 1, d).getDay();
  return day === 0 || day === 1;
}

/**
 * Monthly wrapped is relevant on the last day of the month and the 1st–3rd of the next month.
 */
export function isMonthlyWrappedWindow(dateKey: string): boolean {
  const parts = dateKey.split('-');
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return false;
  if (d >= 1 && d <= 3) return true;
  const tomorrow = new Date(y, m - 1, d + 1);
  return tomorrow.getDate() === 1;
}

/**
 * Returns only the wrapped recaps that are currently relevant (within their date window
 * and having at least one logged session in that period).
 */
export function getAvailableWrappedRecaps(
  logs: readonly ImmersionLog[],
  todayKey: string,
  dailyGoalMinutes: number,
): AvailableWrappedRecap[] {
  const recaps: AvailableWrappedRecap[] = [];

  if (isWeeklyWrappedWindow(todayKey)) {
    const summary = getWrappedSummary(logs, todayKey, dailyGoalMinutes, 'weekly');
    if (summary.totalSessions > 0) {
      recaps.push({ period: 'weekly', summary });
    }
  }

  if (isMonthlyWrappedWindow(todayKey)) {
    const summary = getWrappedSummary(logs, todayKey, dailyGoalMinutes, 'monthly');
    if (summary.totalSessions > 0) {
      recaps.push({ period: 'monthly', summary });
    }
  }

  return recaps;
}
