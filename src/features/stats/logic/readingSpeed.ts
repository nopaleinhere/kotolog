import type { ImmersionCategory, ImmersionLog, LanguageCode, MediaType, ReadingUnit } from '../../../shared/types/immersion';

const READING_MEDIA_IDS = new Set([
  'manga',
  'novel',
  'light_novel',
  'book',
  'article',
  'visual_novel',
  'vn',
  'ebook',
  'news',
  'reading',
]);

export function isReadingSession(category: ImmersionCategory, media: MediaType): boolean {
  const cat = String(category ?? '').toLowerCase();
  const med = String(media ?? '').toLowerCase();
  if (cat.includes('reading') || cat.includes('read') || cat.includes('baca')) {
    return true;
  }
  return READING_MEDIA_IDS.has(med) || med.includes('read') || med.includes('book') || med.includes('manga') || med.includes('novel');
}

export function computeReadingSpeedPerHour(amount: number, durationMinutes: number): number {
  if (!Number.isFinite(amount) || !Number.isFinite(durationMinutes) || amount <= 0 || durationMinutes <= 0) {
    return 0;
  }
  return Math.round((amount / durationMinutes) * 60);
}

export interface ReadingSpeedPoint {
  logId: string;
  dateKey: string;
  title: string;
  amount: number;
  durationMinutes: number;
  speedPerHour: number;
}

export interface ReadingSpeedSummary {
  unit: ReadingUnit;
  sessionCount: number;
  totalAmount: number;
  totalMinutes: number;
  averageSpeedPerHour: number;
  bestSpeedPerHour: number;
  latestSpeedPerHour: number;
  trendDeltaPercent: number | null;
  recentPoints: ReadingSpeedPoint[];
}

export function computeReadingSpeedSummary(
  logs: ImmersionLog[],
  language: LanguageCode,
  unit: ReadingUnit,
): ReadingSpeedSummary {
  const matching = logs
    .filter(
      (log) =>
        (log.language ?? 'ja') === language &&
        typeof log.readingAmount === 'number' &&
        Number.isFinite(log.readingAmount) &&
        log.readingAmount > 0 &&
        (log.readingUnit ?? 'pages') === unit &&
        log.durationMinutes > 0,
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  if (matching.length === 0) {
    return {
      unit,
      sessionCount: 0,
      totalAmount: 0,
      totalMinutes: 0,
      averageSpeedPerHour: 0,
      bestSpeedPerHour: 0,
      latestSpeedPerHour: 0,
      trendDeltaPercent: null,
      recentPoints: [],
    };
  }

  let totalAmount = 0;
  let totalMinutes = 0;
  let bestSpeedPerHour = 0;

  const points: ReadingSpeedPoint[] = matching.map((log) => {
    const amount = Math.round(log.readingAmount ?? 0);
    const speedPerHour = computeReadingSpeedPerHour(amount, log.durationMinutes);
    totalAmount += amount;
    totalMinutes += log.durationMinutes;
    if (speedPerHour > bestSpeedPerHour) bestSpeedPerHour = speedPerHour;
    return {
      logId: log.id,
      dateKey: log.dateKey,
      title: log.title ?? log.dateKey.slice(5),
      amount,
      durationMinutes: log.durationMinutes,
      speedPerHour,
    };
  });

  const averageSpeedPerHour = computeReadingSpeedPerHour(totalAmount, totalMinutes);
  const latestSpeedPerHour = points[points.length - 1].speedPerHour;

  let trendDeltaPercent: number | null = null;
  if (points.length >= 2) {
    const split = Math.floor(points.length / 2);
    const firstHalf = points.slice(0, split);
    const secondHalf = points.slice(split);
    const firstAvg =
      firstHalf.reduce((acc, p) => acc + p.speedPerHour, 0) / Math.max(1, firstHalf.length);
    const secondAvg =
      secondHalf.reduce((acc, p) => acc + p.speedPerHour, 0) / Math.max(1, secondHalf.length);
    if (firstAvg > 0) {
      trendDeltaPercent = Math.round(((secondAvg - firstAvg) / firstAvg) * 100);
    }
  }

  return {
    unit,
    sessionCount: matching.length,
    totalAmount,
    totalMinutes,
    averageSpeedPerHour,
    bestSpeedPerHour,
    latestSpeedPerHour,
    trendDeltaPercent,
    recentPoints: points.slice(-7),
  };
}
