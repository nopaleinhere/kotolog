import { useState } from '@lynx-js/react';

import { BottomSheet } from '../../../shared/components/BottomSheet';
import { formatString, STRINGS } from '../../../shared/locales';
import { getDateProtection, getMonthlyFreezeUsage, shiftDateKey } from '../../../shared/services/analytics';
import type { KotoLogStore } from '../../../state/useKotoLogStore';

interface StreakProtectionSheetProps {
  visible: boolean;
  store: KotoLogStore;
  todayKey: string;
  loggedToday: boolean;
  loggedYesterday: boolean;
  onClose: () => void;
}

export function StreakProtectionSheet({
  visible,
  store,
  todayKey,
  loggedToday,
  loggedYesterday,
  onClose,
}: StreakProtectionSheetProps) {
  const WEEKDAY_OPTIONS: readonly { id: number; label: string }[] =
    STRINGS.stats.streakProtection.weekdays.map((label, id) => ({ id, label }));
  const [feedback, setFeedback] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const protection = store.streakProtection;
  const freezeUsage = getMonthlyFreezeUsage(todayKey, protection);
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const todayProt = getDateProtection(todayKey, protection);
  const yesterdayProt = getDateProtection(yesterdayKey, protection);

  const handleFreeze = (targetKey: string, label: string) => {
    const res = store.activateStreakFreeze(targetKey);
    if (res.ok) {
      setFeedback({
        text: formatString(STRINGS.stats.streakProtection.freezeSuccess, { label }),
        tone: 'success',
      });
    } else {
      setFeedback({
        text: res.error ?? STRINGS.stats.streakProtection.freezeErrorFallback,
        tone: 'error',
      });
    }
  };

  const handleToggleRest = (dayId: number) => {
    const exists = protection.restWeekdays.includes(dayId);
    if (!exists && protection.restWeekdays.length >= 2) {
      setFeedback({ text: STRINGS.stats.streakProtection.restMaxError, tone: 'error' });
      return;
    }
    setFeedback(null);
    store.toggleRestWeekday(dayId);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={() => {
        setFeedback(null);
        onClose();
      }}
      title={STRINGS.stats.streakProtection.sheetTitle}
      subtitle={STRINGS.stats.streakProtection.sheetSubtitle}
      testId="streak-protection-sheet"
    >
      <view className="ProtectionSheetBody">
        {feedback && (
          <view
            className={
              feedback.tone === 'error'
                ? 'ProtectionFeedback ProtectionFeedback--error'
                : 'ProtectionFeedback ProtectionFeedback--success'
            }
          >
            <text
              className={
                feedback.tone === 'error'
                  ? 'ProtectionFeedback__text ProtectionFeedback__text--error'
                  : 'ProtectionFeedback__text ProtectionFeedback__text--success'
              }
            >
              {feedback.text}
            </text>
          </view>
        )}

        {/* Streak Freeze Quota */}
        <view className="ProtectionSection">
          <view className="RowBetween">
            <text className="SectionTitle">{STRINGS.stats.streakProtection.freezeTitle}</text>
            <view className="ProtectionQuotaBadge">
              <text className="ProtectionQuotaBadge__text">
                {formatString(STRINGS.stats.streakProtection.freezeQuota, {
                  remaining: freezeUsage.remaining,
                  quota: freezeUsage.quota,
                })}
              </text>
            </view>
          </view>
          <text className="MutedText">{STRINGS.stats.streakProtection.freezeDesc}</text>

          <view className="ProtectionActionList">
            <view
              data-testid="freeze-today-btn"
              className={
                todayProt === 'freeze' || freezeUsage.remaining <= 0
                  ? 'ProtectionActionBtn ProtectionActionBtn--disabled'
                  : 'ProtectionActionBtn'
              }
              bindtap={() => {
                if (todayProt === 'freeze') {
                  setFeedback({
                    text: STRINGS.stats.streakProtection.freezeAlreadyMsg,
                    tone: 'success',
                  });
                  return;
                }
                handleFreeze(todayKey, STRINGS.stats.streakProtection.freezeTodayLabel);
              }}
            >
              <text className="ProtectionActionBtn__title">
                {todayProt === 'freeze'
                  ? STRINGS.stats.streakProtection.freezeAlreadyProtectedTitle
                  : loggedToday
                    ? STRINGS.stats.streakProtection.freezeBackupTodayTitle
                    : STRINGS.stats.streakProtection.freezeActivateTodayTitle}
              </text>
              <text className="ProtectionActionBtn__sub">
                {todayProt === 'rest'
                  ? STRINGS.stats.streakProtection.freezeAlsoRestSub
                  : todayKey}
              </text>
            </view>

            {!loggedYesterday && yesterdayProt !== 'freeze' && yesterdayProt !== 'rest' && (
              <view
                data-testid="freeze-yesterday-btn"
                className={
                  freezeUsage.remaining <= 0
                    ? 'ProtectionActionBtn ProtectionActionBtn--disabled'
                    : 'ProtectionActionBtn ProtectionActionBtn--yesterday'
                }
                bindtap={() =>
                  handleFreeze(yesterdayKey, STRINGS.stats.streakProtection.freezeYesterdayLabel)
                }
              >
                <text className="ProtectionActionBtn__title">
                  {STRINGS.stats.streakProtection.freezeYesterdayTitle}
                </text>
                <text className="ProtectionActionBtn__sub">
                  {formatString(STRINGS.stats.streakProtection.freezeYesterdaySub, {
                    date: yesterdayKey,
                  })}
                </text>
              </view>
            )}
          </view>
        </view>

        {/* Rest Days */}
        <view className="ProtectionSection">
          <view className="RowBetween">
            <text className="SectionTitle">{STRINGS.stats.streakProtection.restTitle}</text>
            <text className="CardInfoMeta">
              {formatString(STRINGS.stats.streakProtection.restCount, {
                count: protection.restWeekdays.length,
              })}
            </text>
          </view>
          <text className="MutedText">{STRINGS.stats.streakProtection.restDesc}</text>
          <view className="ProtectionWeekdayGrid">
            {WEEKDAY_OPTIONS.map((day) => {
              const active = protection.restWeekdays.includes(day.id);
              return (
                <view
                  key={day.id}
                  data-testid={`rest-weekday-${day.id}`}
                  className={
                    active
                      ? 'ProtectionWeekdayPill ProtectionWeekdayPill--active'
                      : 'ProtectionWeekdayPill'
                  }
                  bindtap={() => handleToggleRest(day.id)}
                >
                  <text
                    className={
                      active
                        ? 'ProtectionWeekdayPill__text ProtectionWeekdayPill__text--active'
                        : 'ProtectionWeekdayPill__text'
                    }
                  >
                    {day.label}
                  </text>
                </view>
              );
            })}
          </view>
        </view>
      </view>
    </BottomSheet>
  );
}
