import { Icon } from './Icon';
import type { AppTheme } from '../types/immersion';

export type StreakFlameTier = 'idle' | 'spark' | 'blaze' | 'inferno';

export interface StreakFlameMeta {
  tier: StreakFlameTier;
  color: string;
  innerColor: string;
  size: number;
  sparkCount: number;
  hasCore: boolean;
}

export function getStreakFlameTier(
  currentStreak: number,
  theme: AppTheme = 'dark',
): StreakFlameMeta {
  const isLight = theme === 'light';

  if (currentStreak >= 30) {
    return {
      tier: 'inferno',
      color: isLight ? '#0284c7' : '#38bdf8',
      innerColor: isLight ? '#7dd3fc' : '#e0f2fe',
      size: 27,
      sparkCount: 3,
      hasCore: true,
    };
  }

  if (currentStreak >= 7) {
    return {
      tier: 'blaze',
      color: isLight ? '#ea580c' : '#f97316',
      innerColor: isLight ? '#facc15' : '#fde047',
      size: 26,
      sparkCount: 2,
      hasCore: true,
    };
  }

  if (currentStreak >= 1) {
    return {
      tier: 'spark',
      color: isLight ? '#d97706' : '#fbbf24',
      innerColor: isLight ? '#fde047' : '#fef08a',
      size: 24,
      sparkCount: 0,
      hasCore: false,
    };
  }

  return {
    tier: 'idle',
    color: isLight ? '#64748b' : '#94a3b8',
    innerColor: isLight ? '#64748b' : '#94a3b8',
    size: 24,
    sparkCount: 0,
    hasCore: false,
  };
}

export interface StreakFlameProps {
  streak: number;
  theme?: AppTheme;
}

export function StreakFlame({ streak, theme = 'dark' }: StreakFlameProps) {
  const meta = getStreakFlameTier(streak, theme);

  return (
    <view
      className={`StreakFlame StreakFlame--${meta.tier}`}
      data-testid={`streak-flame-${meta.tier}`}
    >
      {meta.tier === 'idle' ? (
        <view className="StreakFlame__outer StreakFlame__outer--idle">
          <Icon name="flame" size={meta.size} color={meta.color} />
        </view>
      ) : (
        <>
          <view className={`StreakFlame__aura StreakFlame__aura--${meta.tier}`} />
          <view className={`StreakFlame__outer StreakFlame__outer--${meta.tier}`}>
            <Icon name="flame" size={meta.size} color={meta.color} />
          </view>
          <view className={`StreakFlame__inner StreakFlame__inner--${meta.tier}`}>
            <Icon
              name="flame"
              size={Math.round(meta.size * 0.62)}
              color={meta.innerColor}
            />
          </view>
          {meta.hasCore && (
            <>
              <view className={`StreakFlame__lick StreakFlame__lick--${meta.tier}`} />
              <view className={`StreakFlame__core StreakFlame__core--${meta.tier}`} />
            </>
          )}
          {meta.sparkCount > 0 && (
            <view className="StreakFlame__sparks">
              <view className={`StreakFlame__ember StreakFlame__ember--1 StreakFlame__ember--${meta.tier}`} />
              <view className={`StreakFlame__ember StreakFlame__ember--2 StreakFlame__ember--${meta.tier}`} />
              {meta.sparkCount >= 3 && (
                <view className={`StreakFlame__ember StreakFlame__ember--3 StreakFlame__ember--${meta.tier}`} />
              )}
            </view>
          )}
        </>
      )}
    </view>
  );
}
