import { AppButton } from '../../../shared/components/AppButton';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from '../../../shared/components/overlayTouchGuard';
import { useEffect, useState } from '@lynx-js/react';

import {
  shareSystemWrappedCard,
  useBackDismissable,
  useWrappedShareResultListener,
} from '../../../shared/hooks/useAndroidBackHandler';
import { RARITY_META } from '../../profile/logic/achievements';
import { formatDuration, getWrappedSummary, type WrappedPeriod } from '../../../shared/services/analytics';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { AchievementProgress } from '../../../shared/types/immersion';
import { formatString, STRINGS } from '../../../shared/locales';

interface WrappedModalProps {
  open: boolean;
  initialPeriod?: WrappedPeriod;
  store: KotoLogStore;
  todayKey: string;
  activeTitle: AchievementProgress;
  onClose: () => void;
}

export function WrappedModal({
  open,
  initialPeriod = 'weekly',
  store,
  todayKey,
  activeTitle,
  onClose,
}: WrappedModalProps) {
  const [period, setPeriod] = useState<WrappedPeriod>(initialPeriod);
  const [shareNotice, setShareNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (open) {
      setPeriod(initialPeriod);
      setShareNotice(null);
    }
  }, [open, initialPeriod]);

  useBackDismissable(open, onClose);

  useWrappedShareResultListener((ok, message) => {
    setShareNotice({
      text:
        message ||
        (ok ? STRINGS.stats.wrapped.shareReady : STRINGS.stats.wrapped.shareFailed),
      tone: ok ? 'success' : 'error',
    });
  });

  if (!open) return null;

  const summary = getWrappedSummary(store.logs, todayKey, store.dailyGoalMinutes, period);
  const rarityMeta = RARITY_META[activeTitle.rarity];
  const displayTitle = activeTitle.title || activeTitle.name;

  const handleShare = () => {
    const payload = JSON.stringify({
      periodLabel: summary.periodLabel,
      dateRangeLabel: summary.dateRangeLabel,
      totalDuration: formatDuration(summary.totalMinutes),
      totalSessions: summary.totalSessions,
      activeDays: summary.activeDays,
      currentStreak: summary.currentStreak,
      topLanguageLabel: summary.topLanguageLabel,
      topLanguageColor: summary.topLanguageColor,
      topMediaLabel: summary.topMediaLabel,
      userName: store.userName,
      titleName: displayTitle,
      titleColor: rarityMeta.color,
    });
    const launched = shareSystemWrappedCard(payload);
    if (!launched) {
      setShareNotice({
        text: STRINGS.stats.wrapped.shareAndroidOnly,
        tone: 'error',
      });
    }
  };

  return (
    <view className="ModalBackdrop" {...OVERLAY_TOUCH_GUARD}>
      <view className="WrappedModalCard" data-testid="wrapped-modal" {...OVERLAY_SURFACE_GUARD}>
        <view className="RowBetween">
          <text className="SectionTitle">{STRINGS.stats.ui.kotologWrapped}</text>
          <view className="WrappedPeriodToggle">
            <view
              data-testid="wrapped-period-weekly"
              className={
                period === 'weekly'
                  ? 'WrappedPeriodToggle__item WrappedPeriodToggle__item--active'
                  : 'WrappedPeriodToggle__item'
              }
              bindtap={() => {
                setPeriod('weekly');
                setShareNotice(null);
              }}
            >
              <text
                className={
                  period === 'weekly'
                    ? 'WrappedPeriodToggle__text WrappedPeriodToggle__text--active'
                    : 'WrappedPeriodToggle__text'
                }
              >{STRINGS.stats.ui.mingguan}</text>
            </view>
            <view
              data-testid="wrapped-period-monthly"
              className={
                period === 'monthly'
                  ? 'WrappedPeriodToggle__item WrappedPeriodToggle__item--active'
                  : 'WrappedPeriodToggle__item'
              }
              bindtap={() => {
                setPeriod('monthly');
                setShareNotice(null);
              }}
            >
              <text
                className={
                  period === 'monthly'
                    ? 'WrappedPeriodToggle__text WrappedPeriodToggle__text--active'
                    : 'WrappedPeriodToggle__text'
                }
              >{STRINGS.stats.ui.bulanan}</text>
            </view>
          </view>
        </view>

        {/* Live Share Card Preview */}
        <view className={`WrappedPreview WrappedPreview--${period}`}>
          <view className="WrappedPreview__topRow">
            <view className="WrappedPreview__brandRow">
              <view className={`WrappedPreview__logo WrappedPreview__logo--${period}`}>
                <text className="WrappedPreview__logoText">K</text>
              </view>
              <text className="WrappedPreview__brand">{STRINGS.stats.ui.kotolog}</text>
            </view>
            <view
              className="WrappedPreview__pillBox"
              style={{ borderColor: summary.topLanguageColor, backgroundColor: `${summary.topLanguageColor}22` }}
            >
              <text className="WrappedPreview__pill" style={{ color: summary.topLanguageColor }}>
                {summary.periodLabel}
              </text>
            </view>
          </view>

          {/* Clean Editorial Identity Block (no card box, no avatar, plain Gelar text) */}
          <view className="WrappedPreview__identity">
            <text className="WrappedPreview__userName">{store.userName}</text>
            <text className="WrappedPreview__gelar" style={{ color: rarityMeta.color }}>
              {`✦ ${displayTitle}`}
            </text>
            <text className="WrappedPreview__date">{summary.dateRangeLabel}</text>
          </view>

          <view className="WrappedPreview__divider" />

          <view className="WrappedPreview__hero">
            <text className="WrappedPreview__heroLabel">{STRINGS.stats.ui.totalImersi}</text>
            <text className="WrappedPreview__heroValue">{formatDuration(summary.totalMinutes)}</text>
            <text className="WrappedPreview__sessions" style={{ color: summary.topLanguageColor }}>
              {formatString(STRINGS.stats.wrapped.sessionsRecorded, {
                count: summary.totalSessions,
              })}
            </text>
            {period === 'monthly' && (
              <text className="WrappedPreview__monthlyHighlight">
                {formatString(STRINGS.stats.wrapped.monthlyAvgHighlight, {
                  duration: formatDuration(summary.avgDailyMinutes),
                })}
              </text>
            )}
          </view>

          <view className="WrappedPreview__grid">
            <view className="WrappedPreview__tile">
              <text className="WrappedPreview__tileLabel">{STRINGS.stats.ui.streak2}</text>
              <text className="WrappedPreview__tileVal" style={{ color: '#FBBF24' }}>
                {formatString(STRINGS.stats.overview.daysValue, { days: summary.currentStreak })}
              </text>
            </view>
            <view className="WrappedPreview__tile">
              <text className="WrappedPreview__tileLabel">{STRINGS.stats.ui.hariAktif2}</text>
              <text className="WrappedPreview__tileVal" style={{ color: '#34D399' }}>
                {formatString(STRINGS.stats.overview.daysValue, { days: summary.activeDays })}
              </text>
            </view>
          </view>
          <view className="WrappedPreview__grid">
            <view className="WrappedPreview__tile">
              <text className="WrappedPreview__tileLabel">{STRINGS.stats.ui.bahasa}</text>
              <text className="WrappedPreview__tileVal" style={{ color: summary.topLanguageColor }}>
                {summary.topLanguageLabel}
              </text>
            </view>
            <view className="WrappedPreview__tile">
              <text className="WrappedPreview__tileLabel">{STRINGS.stats.ui.media}</text>
              <text className="WrappedPreview__tileVal">{summary.topMediaLabel}</text>
            </view>
          </view>

          <view className="WrappedPreview__footer">
            <text className="WrappedPreview__watermark">
              {"It's "}
              <text className="WrappedPreview__watermarkBold">{STRINGS.stats.ui.sedate}</text>
              {" Time"}
            </text>
          </view>
        </view>

        {shareNotice && (
          <text
            className={
              shareNotice.tone === 'error'
                ? 'WrappedNotice WrappedNotice--error'
                : 'WrappedNotice WrappedNotice--success'
            }
          >
            {shareNotice.text}
          </text>
        )}

        <view className="ButtonRow WrappedActions">
          <AppButton
            variant="secondary"
            flex
            testId="wrapped-close-btn"
            label={STRINGS.stats.ui.tutup}
            onPress={onClose}
          />
          <AppButton
            variant="primary"
            flex
            testId="wrapped-share-btn"
            label={STRINGS.stats.ui.bagikanPng}
            onPress={handleShare}
          />
        </view>
      </view>
    </view>
  );
}
