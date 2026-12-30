import { getComprehensionPulse, shiftDateKey } from '../../../shared/services/analytics';
import type { ImmersionLog, LanguageCode } from '../../../shared/types/immersion';

export type RoadmapFramework = 'JLPT' | 'TOPIK' | 'CEFR';

export interface RoadmapTierDefinition {
  code: string;
  targetHours: number;
  minComprehensionPercent: number;
}

export interface RoadmapTierStatus extends RoadmapTierDefinition {
  status: 'done' | 'current' | 'upcoming';
}

export interface LanguageRoadmapResult {
  framework: RoadmapFramework;
  language: LanguageCode;
  totalHours: number;
  avgComprehensionPercent: number | null;
  currentTier: RoadmapTierDefinition | null;
  nextTier: RoadmapTierDefinition | null;
  tiers: RoadmapTierStatus[];
  progressPercent: number;
  remainingHours: number;
  recent30dHoursPerDay: number;
  estimatedDaysToNext: number | null;
  estimatedDateKey: string | null;
}

const JLPT_TIERS: readonly RoadmapTierDefinition[] = [
  { code: 'N5', targetHours: 150, minComprehensionPercent: 35 },
  { code: 'N4', targetHours: 350, minComprehensionPercent: 50 },
  { code: 'N3', targetHours: 700, minComprehensionPercent: 60 },
  { code: 'N2', targetHours: 1200, minComprehensionPercent: 72 },
  { code: 'N1', targetHours: 2200, minComprehensionPercent: 85 },
];

const TOPIK_TIERS: readonly RoadmapTierDefinition[] = [
  { code: 'I-1', targetHours: 120, minComprehensionPercent: 35 },
  { code: 'I-2', targetHours: 280, minComprehensionPercent: 50 },
  { code: 'II-3', targetHours: 550, minComprehensionPercent: 60 },
  { code: 'II-4', targetHours: 900, minComprehensionPercent: 70 },
  { code: 'II-5', targetHours: 1400, minComprehensionPercent: 80 },
  { code: 'II-6', targetHours: 2000, minComprehensionPercent: 88 },
];

const CEFR_TIERS: readonly RoadmapTierDefinition[] = [
  { code: 'A1', targetHours: 100, minComprehensionPercent: 35 },
  { code: 'A2', targetHours: 220, minComprehensionPercent: 48 },
  { code: 'B1', targetHours: 450, minComprehensionPercent: 60 },
  { code: 'B2', targetHours: 800, minComprehensionPercent: 72 },
  { code: 'C1', targetHours: 1300, minComprehensionPercent: 82 },
  { code: 'C2', targetHours: 2000, minComprehensionPercent: 90 },
];

export function getRoadmapFramework(language: LanguageCode): RoadmapFramework {
  if (language === 'ja') return 'JLPT';
  if (language === 'ko') return 'TOPIK';
  return 'CEFR';
}

export function getRoadmapTiers(language: LanguageCode): readonly RoadmapTierDefinition[] {
  if (language === 'ja') return JLPT_TIERS;
  if (language === 'ko') return TOPIK_TIERS;
  return CEFR_TIERS;
}

export function computeLanguageRoadmap(
  logs: ImmersionLog[],
  language: LanguageCode,
  todayKey: string,
): LanguageRoadmapResult {
  const framework = getRoadmapFramework(language);
  const defs = getRoadmapTiers(language);
  const langLogs = logs.filter((l) => (l.language ?? 'ja') === language);
  const totalMinutes = langLogs.reduce((acc, l) => acc + Math.max(0, l.durationMinutes), 0);
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

  const pulse = getComprehensionPulse(langLogs);
  const avgComprehensionPercent = pulse.ratedSessions > 0 ? pulse.avgPercent : null;

  let currentIdx = -1;
  for (let i = 0; i < defs.length; i += 1) {
    if (totalHours >= defs[i].targetHours) {
      currentIdx = i;
    }
  }

  const currentTier = currentIdx >= 0 ? defs[currentIdx] : null;
  const nextTier = currentIdx + 1 < defs.length ? defs[currentIdx + 1] : null;

  const tiers: RoadmapTierStatus[] = defs.map((def, idx) => ({
    ...def,
    status:
      idx <= currentIdx
        ? 'done'
        : idx === currentIdx + 1
          ? 'current'
          : 'upcoming',
  }));

  const floorHours = currentTier ? currentTier.targetHours : 0;
  const ceilHours = nextTier ? nextTier.targetHours : defs[defs.length - 1].targetHours;
  const span = Math.max(1, ceilHours - floorHours);
  const progressPercent = nextTier
    ? Math.max(0, Math.min(100, Math.round(((totalHours - floorHours) / span) * 100)))
    : 100;
  const remainingHours = nextTier ? Math.max(0, Math.round((nextTier.targetHours - totalHours) * 10) / 10) : 0;

  const windowStartKey = shiftDateKey(todayKey, -29);
  const recent30dMinutes = langLogs
    .filter((l) => l.dateKey >= windowStartKey && l.dateKey <= todayKey)
    .reduce((acc, l) => acc + Math.max(0, l.durationMinutes), 0);
  const recent30dHoursPerDay = Math.round((recent30dMinutes / 60 / 30) * 100) / 100;

  let estimatedDaysToNext: number | null = null;
  let estimatedDateKey: string | null = null;
  if (nextTier && remainingHours > 0 && recent30dHoursPerDay > 0) {
    estimatedDaysToNext = Math.max(1, Math.ceil(remainingHours / recent30dHoursPerDay));
    estimatedDateKey = shiftDateKey(todayKey, estimatedDaysToNext);
  }

  return {
    framework,
    language,
    totalHours,
    avgComprehensionPercent,
    currentTier,
    nextTier,
    tiers,
    progressPercent,
    remainingHours,
    recent30dHoursPerDay,
    estimatedDaysToNext,
    estimatedDateKey,
  };
}
