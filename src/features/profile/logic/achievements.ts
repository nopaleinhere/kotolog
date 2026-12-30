import commonCrest from '../../../assets/crest-plates/common.png';
import epicCrest from '../../../assets/crest-plates/epic.png';
import legendaryCrest from '../../../assets/crest-plates/legendary.png';
import rareCrest from '../../../assets/crest-plates/rare.png';
import commonPlate from '../../../assets/title-plates/common.png';
import epicPlate from '../../../assets/title-plates/epic.png';
import legendaryPlate from '../../../assets/title-plates/legendary.png';
import rarePlate from '../../../assets/title-plates/rare.png';
import type {
  AchievementDefinition,
  AchievementProgress,
  AchievementRarity,
  ImmersionLog,
} from '../../../shared/types/immersion';
import { getHabitStats, getTotalMinutes, getVerifiedLiveMinutes } from '../../../shared/services/analytics';
import { STRINGS } from '../../../shared/locales';

export const RARITY_META: Record<
  AchievementRarity,
  {
    readonly label: string;
    tierCode: string;
    color: string;
    lightColor: string;
    softBg: string;
    border: string;
    gradient: string;
    glow: string;
    plateImage: string;
    crestImage: string;
    textGlow: string;
  }
> = {
  common: {
    get label() { return STRINGS.profile.rarities.common; },
    tierCode: 'C',
    color: '#E2E8F0',
    lightColor: '#475569',
    softBg: 'rgba(148, 163, 184, 0.14)',
    border: 'rgba(148, 163, 184, 0.35)',
    gradient: 'linear-gradient(90deg, rgba(148, 163, 184, 0.24) 0%, rgba(30, 41, 59, 0.72) 100%)',
    glow: 'rgba(148, 163, 184, 0.45)',
    plateImage: commonPlate,
    crestImage: commonCrest,
    textGlow: '0 0 8px rgba(226, 232, 240, 0.45)',
  },
  rare: {
    get label() { return STRINGS.profile.rarities.rare; },
    tierCode: 'R',
    color: '#7DD3FC',
    lightColor: '#0284C7',
    softBg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.4)',
    gradient:
      'linear-gradient(90deg, rgba(56, 189, 248, 0.30) 0%, rgba(14, 116, 144, 0.16) 65%, rgba(15, 23, 42, 0.75) 100%)',
    glow: 'rgba(56, 189, 248, 0.55)',
    plateImage: rarePlate,
    crestImage: rareCrest,
    textGlow: '0 0 10px rgba(56, 189, 248, 0.65)',
  },
  epic: {
    get label() { return STRINGS.profile.rarities.epic; },
    tierCode: 'E',
    color: '#E9D5FF',
    lightColor: '#7E22CE',
    softBg: 'rgba(192, 132, 252, 0.14)',
    border: 'rgba(192, 132, 252, 0.42)',
    gradient:
      'linear-gradient(90deg, rgba(192, 132, 252, 0.34) 0%, rgba(126, 34, 206, 0.20) 65%, rgba(15, 23, 42, 0.78) 100%)',
    glow: 'rgba(192, 132, 252, 0.6)',
    plateImage: epicPlate,
    crestImage: epicCrest,
    textGlow: '0 0 10px rgba(192, 132, 252, 0.7)',
  },
  legendary: {
    get label() { return STRINGS.profile.rarities.legendary; },
    tierCode: 'S',
    color: '#FDE68A',
    lightColor: '#B45309',
    softBg: 'rgba(251, 191, 36, 0.16)',
    border: 'rgba(251, 191, 36, 0.45)',
    gradient:
      'linear-gradient(90deg, rgba(251, 191, 36, 0.38) 0%, rgba(217, 119, 6, 0.22) 65%, rgba(28, 25, 23, 0.80) 100%)',
    glow: 'rgba(251, 191, 36, 0.65)',
    plateImage: legendaryPlate,
    crestImage: legendaryCrest,
    textGlow: '0 0 12px rgba(251, 191, 36, 0.8)',
  },
};

export const ACHIEVEMENT_DEFINITIONS: readonly AchievementDefinition[] = [
  {
    id: 'starter_wanderer',
    get name() { return STRINGS.profile.achievements.starter_wanderer.name; },
    get title() { return STRINGS.profile.achievements.starter_wanderer.title; },
    get description() { return STRINGS.profile.achievements.starter_wanderer.description; },
    rarity: 'common',
    icon: 'compass',
    priority: 1,
    target: 1,
    get unit() { return STRINGS.profile.achievements.starter_wanderer.unit; },
  },
  {
    id: 'first_step',
    get name() { return STRINGS.profile.achievements.first_step.name; },
    get title() { return STRINGS.profile.achievements.first_step.title; },
    get description() { return STRINGS.profile.achievements.first_step.description; },
    rarity: 'common',
    icon: 'spark',
    priority: 10,
    target: 1,
    get unit() { return STRINGS.profile.achievements.first_step.unit; },
  },
  {
    id: 'streak_3',
    get name() { return STRINGS.profile.achievements.streak_3.name; },
    get title() { return STRINGS.profile.achievements.streak_3.title; },
    get description() { return STRINGS.profile.achievements.streak_3.description; },
    rarity: 'common',
    icon: 'flame',
    priority: 20,
    target: 3,
    get unit() { return STRINGS.profile.achievements.streak_3.unit; },
  },
  {
    id: 'streak_7',
    get name() { return STRINGS.profile.achievements.streak_7.name; },
    get title() { return STRINGS.profile.achievements.streak_7.title; },
    get description() { return STRINGS.profile.achievements.streak_7.description; },
    rarity: 'rare',
    icon: 'shield',
    priority: 30,
    target: 7,
    get unit() { return STRINGS.profile.achievements.streak_7.unit; },
  },
  {
    id: 'marathon_day',
    get name() { return STRINGS.profile.achievements.marathon_day.name; },
    get title() { return STRINGS.profile.achievements.marathon_day.title; },
    get description() { return STRINGS.profile.achievements.marathon_day.description; },
    rarity: 'rare',
    icon: 'trident',
    priority: 35,
    target: 120,
    get unit() { return STRINGS.profile.achievements.marathon_day.unit; },
  },
  {
    id: 'polymath_media',
    get name() { return STRINGS.profile.achievements.polymath_media.name; },
    get title() { return STRINGS.profile.achievements.polymath_media.title; },
    get description() { return STRINGS.profile.achievements.polymath_media.description; },
    rarity: 'rare',
    icon: 'prism',
    priority: 40,
    target: 4,
    get unit() { return STRINGS.profile.achievements.polymath_media.unit; },
  },
  {
    id: 'hours_10',
    get name() { return STRINGS.profile.achievements.hours_10.name; },
    get title() { return STRINGS.profile.achievements.hours_10.title; },
    get description() { return STRINGS.profile.achievements.hours_10.description; },
    rarity: 'rare',
    icon: 'tome',
    priority: 45,
    target: 10,
    get unit() { return STRINGS.profile.achievements.hours_10.unit; },
  },
  {
    id: 'balanced_refold',
    get name() { return STRINGS.profile.achievements.balanced_refold.name; },
    get title() { return STRINGS.profile.achievements.balanced_refold.title; },
    get description() { return STRINGS.profile.achievements.balanced_refold.description; },
    rarity: 'epic',
    icon: 'flask',
    priority: 55,
    target: 5,
    get unit() { return STRINGS.profile.achievements.balanced_refold.unit; },
  },
  {
    id: 'streak_30',
    get name() { return STRINGS.profile.achievements.streak_30.name; },
    get title() { return STRINGS.profile.achievements.streak_30.title; },
    get description() { return STRINGS.profile.achievements.streak_30.description; },
    rarity: 'epic',
    icon: 'wings',
    priority: 65,
    target: 30,
    get unit() { return STRINGS.profile.achievements.streak_30.unit; },
  },
  {
    id: 'hours_50',
    get name() { return STRINGS.profile.achievements.hours_50.name; },
    get title() { return STRINGS.profile.achievements.hours_50.title; },
    get description() { return STRINGS.profile.achievements.hours_50.description; },
    rarity: 'epic',
    icon: 'swords',
    priority: 75,
    target: 50,
    get unit() { return STRINGS.profile.achievements.hours_50.unit; },
  },
  {
    id: 'hours_100',
    get name() { return STRINGS.profile.achievements.hours_100.name; },
    get title() { return STRINGS.profile.achievements.hours_100.title; },
    get description() { return STRINGS.profile.achievements.hours_100.description; },
    rarity: 'legendary',
    icon: 'crown',
    priority: 100,
    target: 100,
    get unit() { return STRINGS.profile.achievements.hours_100.unit; },
  },
] as const;

export function evaluateAchievements(
  logs: readonly ImmersionLog[],
  todayKey: string,
  dailyGoalMinutes: number,
): AchievementProgress[] {
  const verifiedLogs: ImmersionLog[] = [];
  for (const log of logs) {
    const verified = getVerifiedLiveMinutes(log);
    if (verified > 0) {
      verifiedLogs.push(
        verified === log.durationMinutes ? log : { ...log, durationMinutes: verified },
      );
    }
  }
  const totalMinutes = getTotalMinutes(verifiedLogs);
  const totalHours = Math.floor(totalMinutes / 60);
  const habit = getHabitStats(verifiedLogs, todayKey, dailyGoalMinutes);
  const uniqueMedia = new Set(verifiedLogs.map((l) => l.media)).size;
  const uniqueCategories = new Set(verifiedLogs.map((l) => l.category)).size;

  const progressMap: Record<string, number> = {
    starter_wanderer: 1,
    first_step: verifiedLogs.length,
    streak_3: habit.longestStreak,
    streak_7: habit.longestStreak,
    marathon_day: habit.bestDayMinutes,
    polymath_media: uniqueMedia,
    hours_10: totalHours,
    balanced_refold: uniqueCategories,
    streak_30: habit.longestStreak,
    hours_50: totalHours,
    hours_100: totalHours,
  };

  return ACHIEVEMENT_DEFINITIONS.map((def) => {
    const rawCurrent = progressMap[def.id] ?? 0;
    const current = Math.min(def.target, Math.max(0, rawCurrent));
    const percentage = Math.min(100, Math.round((current / def.target) * 100));
    const unlocked = rawCurrent >= def.target;

    return {
      ...def,
      current,
      percentage,
      unlocked,
    };
  });
}

export function getActiveTitle(
  achievements: readonly AchievementProgress[],
  equippedTitleId: string | null,
): AchievementProgress {
  if (equippedTitleId) {
    const manual = achievements.find((a) => a.id === equippedTitleId && a.unlocked);
    if (manual) return manual;
  }

  // Never auto-equip newly unlocked achievements; keep starter title unless user explicitly equips one
  return achievements[0];
}
