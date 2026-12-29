import { formatDuration, shiftDateKey } from '../../../shared/services/analytics';
import { formatString, STRINGS } from '../../../shared/locales';
import type {
  ChallengeSprintItem,
  ChallengeSprintType,
  ImmersionCategory,
  ImmersionLog,
  LanguageCode,
} from '../../../shared/types/immersion';

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface ChallengePreset {
  id: string;
  label: string;
  title: string;
  type: ChallengeSprintType;
  /** Input target shown to user: hours for 'hours', days for 'active_days'. */
  inputTarget: number;
  durationDays: number;
  category: ImmersionCategory | 'all';
}

export const CHALLENGE_PRESETS: readonly ChallengePreset[] = [
  {
    id: 'listening_30d',
    label: STRINGS.dashboard.challenges.presets.listening30d.label,
    title: STRINGS.dashboard.challenges.presets.listening30d.title,
    type: 'active_days',
    inputTarget: 30,
    durationDays: 30,
    category: 'listening_active',
  },
  {
    id: 'reading_100h',
    label: STRINGS.dashboard.challenges.presets.reading100h.label,
    title: STRINGS.dashboard.challenges.presets.reading100h.title,
    type: 'hours',
    inputTarget: 100,
    durationDays: 90,
    category: 'reading',
  },
  {
    id: 'streak_14d',
    label: STRINGS.dashboard.challenges.presets.streak14d.label,
    title: STRINGS.dashboard.challenges.presets.streak14d.title,
    type: 'active_days',
    inputTarget: 14,
    durationDays: 14,
    category: 'all',
  },
  {
    id: 'immersion_50h',
    label: STRINGS.dashboard.challenges.presets.immersion50h.label,
    title: STRINGS.dashboard.challenges.presets.immersion50h.title,
    type: 'hours',
    inputTarget: 50,
    durationDays: 30,
    category: 'all',
  },
];

export interface ChallengeEvaluation {
  challenge: ChallengeSprintItem;
  currentValue: number;
  targetValue: number;
  percent: number;
  status: 'completed' | 'active' | 'expired';
  daysRemaining: number;
  formattedCurrent: string;
  formattedTarget: string;
  badgeLabel: string;
}

export interface CreateChallengeInput {
  title: string;
  type: ChallengeSprintType;
  /** Minutes when type === 'hours', days when type === 'active_days'. */
  targetValue: number;
  language: LanguageCode | 'all';
  category?: ImmersionCategory | 'all';
  startDateKey: string;
  endDateKey: string;
}

function diffDaysInclusive(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const fromUtc = Date.UTC(fy, (fm || 1) - 1, fd || 1);
  const toUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function sanitizeChallengeItem(raw: unknown): ChallengeSprintItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim().length > 0 ? obj.id.trim() : null;
  const title =
    typeof obj.title === 'string' && obj.title.trim().length > 0 ? obj.title.trim() : null;
  const type: ChallengeSprintType | null =
    obj.type === 'hours' || obj.type === 'active_days' ? obj.type : null;
  const targetValue =
    typeof obj.targetValue === 'number' && Number.isFinite(obj.targetValue) && obj.targetValue > 0
      ? Math.round(obj.targetValue)
      : null;
  const startDateKey =
    typeof obj.startDateKey === 'string' && DATE_KEY_PATTERN.test(obj.startDateKey)
      ? obj.startDateKey
      : null;
  const endDateKey =
    typeof obj.endDateKey === 'string' && DATE_KEY_PATTERN.test(obj.endDateKey)
      ? obj.endDateKey
      : null;

  if (!id || !title || !type || targetValue === null || !startDateKey || !endDateKey) {
    return null;
  }

  const language: LanguageCode | 'all' =
    typeof obj.language === 'string' && obj.language.trim().length > 0
      ? (obj.language.trim() as LanguageCode | 'all')
      : 'all';
  const category: ImmersionCategory | 'all' =
    typeof obj.category === 'string' && obj.category.trim().length > 0
      ? (obj.category.trim() as ImmersionCategory | 'all')
      : 'all';
  const createdAt =
    typeof obj.createdAt === 'string' && obj.createdAt.trim().length > 0
      ? obj.createdAt
      : new Date().toISOString();

  return {
    id,
    title,
    type,
    targetValue,
    language,
    category,
    startDateKey,
    endDateKey: endDateKey < startDateKey ? startDateKey : endDateKey,
    createdAt,
  };
}

export function sanitizeChallenges(raw: unknown): ChallengeSprintItem[] {
  if (!Array.isArray(raw)) return [];
  const items: ChallengeSprintItem[] = [];
  for (const entry of raw) {
    const clean = sanitizeChallengeItem(entry);
    if (clean) items.push(clean);
  }
  return items;
}

export function createChallengeSprint(
  list: ChallengeSprintItem[],
  input: CreateChallengeInput,
): ChallengeSprintItem[] {
  const title = input.title.trim();
  const targetValue = Math.round(input.targetValue);
  if (!title || targetValue <= 0) return list;
  const start = DATE_KEY_PATTERN.test(input.startDateKey)
    ? input.startDateKey
    : new Date().toISOString().slice(0, 10);
  const end =
    DATE_KEY_PATTERN.test(input.endDateKey) && input.endDateKey >= start
      ? input.endDateKey
      : shiftDateKey(start, 29);

  const item: ChallengeSprintItem = {
    id: `chl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title,
    type: input.type,
    targetValue,
    language: input.language,
    category: input.category ?? 'all',
    startDateKey: start,
    endDateKey: end,
    createdAt: new Date().toISOString(),
  };

  return [item, ...list];
}

export function deleteChallengeSprint(
  list: ChallengeSprintItem[],
  id: string,
): ChallengeSprintItem[] {
  return list.filter((item) => item.id !== id);
}

export function evaluateChallenge(
  challenge: ChallengeSprintItem,
  logs: ImmersionLog[],
  todayKey: string,
): ChallengeEvaluation {
  const matching = logs.filter((log) => {
    if (log.dateKey < challenge.startDateKey || log.dateKey > challenge.endDateKey) {
      return false;
    }
    if (challenge.language !== 'all' && (log.language ?? 'ja') !== challenge.language) {
      return false;
    }
    if (challenge.category && challenge.category !== 'all') {
      if (challenge.category === 'listening_active') {
        return log.category === 'listening_active' || log.category === 'listening_passive';
      }
      if (challenge.category === 'reading') {
        return log.category === 'reading' || log.category === 'reading_intensive';
      }
      return log.category === challenge.category;
    }
    return true;
  });

  const currentValue =
    challenge.type === 'hours'
      ? matching.reduce((sum, log) => sum + log.durationMinutes, 0)
      : new Set(matching.map((log) => log.dateKey)).size;

  const targetValue = Math.max(1, challenge.targetValue);
  const percent = Math.min(100, Math.round((currentValue / targetValue) * 100));
  const rawRemaining = diffDaysInclusive(todayKey, challenge.endDateKey);
  const daysRemaining = Math.max(0, rawRemaining);

  let status: ChallengeEvaluation['status'] = 'active';
  if (currentValue >= targetValue) {
    status = 'completed';
  } else if (todayKey > challenge.endDateKey) {
    status = 'expired';
  }

  const formattedCurrent =
    challenge.type === 'hours'
      ? formatDuration(currentValue)
      : `${currentValue} ${STRINGS.common.time.daysUnit}`;
  const formattedTarget =
    challenge.type === 'hours'
      ? formatDuration(targetValue)
      : `${targetValue} ${STRINGS.common.time.daysUnit}`;

  const badgeLabel =
    status === 'completed'
      ? STRINGS.dashboard.challenges.statusCompleted
      : status === 'expired'
        ? STRINGS.dashboard.challenges.statusExpired
        : daysRemaining === 0
          ? STRINGS.common.time.lastDay
          : formatString(STRINGS.common.time.daysRemaining, { days: daysRemaining });

  return {
    challenge,
    currentValue,
    targetValue,
    percent,
    status,
    daysRemaining,
    formattedCurrent,
    formattedTarget,
    badgeLabel,
  };
}
