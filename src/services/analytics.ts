import { CATEGORIES, MEDIA_TYPES, REFOLD_MILESTONES } from '../constants/immersion';
import type { ImmersionCategory, ImmersionLog, MediaType, Milestone } from '../types/immersion';

export function getLocalDateKey(date: Date = new Date(), endOfDayHour = 0): string {
  const effective =
    endOfDayHour > 0 ? new Date(date.getTime() - endOfDayHour * 60 * 60 * 1000) : date;
  const year = effective.getFullYear();
  const month = String(effective.getMonth() + 1).padStart(2, '0');
  const day = String(effective.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function formatDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}j`;
  return `${hours}j ${mins}m`;
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getTotalMinutes(logs: readonly ImmersionLog[]): number {
  return logs.reduce((acc, log) => acc + log.durationMinutes, 0);
}

export function getTodayMinutes(logs: readonly ImmersionLog[], todayKey: string): number {
  return logs
    .filter((log) => log.dateKey === todayKey)
    .reduce((acc, log) => acc + log.durationMinutes, 0);
}

export function getCurrentStreak(logs: readonly ImmersionLog[], todayKey: string): number {
  if (logs.length === 0) return 0;

  const activeDays = new Set<string>();
  for (const log of logs) {
    if (log.durationMinutes > 0) {
      activeDays.add(log.dateKey);
    }
  }

  // If user has logged today, count backwards from today; otherwise allow yesterday's streak to stay alive
  let cursor = activeDays.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  if (!activeDays.has(cursor)) return 0;

  let streak = 0;
  while (activeDays.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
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
  const totals: Record<ImmersionCategory, number> = {
    listening_active: 0,
    listening_passive: 0,
    reading: 0,
    anki: 0,
    output: 0,
  };
  const counts: Record<ImmersionCategory, number> = {
    listening_active: 0,
    listening_passive: 0,
    reading: 0,
    anki: 0,
    output: 0,
  };

  for (const log of logs) {
    totals[log.category] += log.durationMinutes;
    counts[log.category] += 1;
  }

  const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0);

  return CATEGORIES.map((cat) => {
    const minutes = totals[cat.id];
    const percentage = grandTotal > 0 ? Math.round((minutes / grandTotal) * 100) : 0;
    return {
      category: cat.id,
      label: cat.label,
      color: cat.color,
      minutes,
      sessions: counts[cat.id],
      percentage,
    };
  });
}

export interface DailySummaryItem {
  dateKey: string;
  shortLabel: string;
  minutes: number;
}

const SHORT_WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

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
      shortLabel: offset === 0 ? 'Hari Ini' : SHORT_WEEKDAYS[dt.getDay()],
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
  const totals: Record<MediaType, number> = {
    anime: 0,
    youtube: 0,
    podcast: 0,
    manga: 0,
    novel: 0,
    srs: 0,
    other: 0,
  };
  const counts: Record<MediaType, number> = {
    anime: 0,
    youtube: 0,
    podcast: 0,
    manga: 0,
    novel: 0,
    srs: 0,
    other: 0,
  };

  for (const log of logs) {
    totals[log.media] += log.durationMinutes;
    counts[log.media] += 1;
  }

  const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0);

  return MEDIA_TYPES.map((m) => ({
    media: m.id,
    label: m.label,
    minutes: totals[m.id],
    sessions: counts[m.id],
    percentage: grandTotal > 0 ? Math.round((totals[m.id] / grandTotal) * 100) : 0,
  }))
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
}

export interface HabitStats {
  currentStreak: number;
  longestStreak: number;
  loggedToday: boolean;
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

export function getLongestStreak(logs: readonly ImmersionLog[]): number {
  const activeDays = new Set<string>();
  for (const log of logs) {
    if (log.durationMinutes > 0) {
      activeDays.add(log.dateKey);
    }
  }
  if (activeDays.size === 0) return 0;

  const sorted = Array.from(activeDays).sort();
  let best = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    if (shiftDateKey(sorted[i - 1], 1) === sorted[i]) {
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
): HabitStats {
  const dayTotals = new Map<string, number>();
  for (const log of logs) {
    if (log.durationMinutes > 0) {
      dayTotals.set(log.dateKey, (dayTotals.get(log.dateKey) ?? 0) + log.durationMinutes);
    }
  }

  const currentStreak = getCurrentStreak(logs, todayKey);
  const longestStreak = getLongestStreak(logs);
  const loggedToday = (dayTotals.get(todayKey) ?? 0) > 0;
  const totalActiveDays = dayTotals.size;

  // 7-day rolling window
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

  // 30-day rolling window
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

  // 28-day (4-week) heatmap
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
    });
  }

  // Best single day & best weekday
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

  const totalAll = getTotalMinutes(logs);
  const avgSessionMinutes = logs.length > 0 ? Math.round(totalAll / logs.length) : 0;

  return {
    currentStreak,
    longestStreak,
    loggedToday,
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
