import { useEffect, useState } from '@lynx-js/react';

import logoK from '../../../assets/logo-k.png';
import { AppButton } from '../../../shared/components/AppButton';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from '../../../shared/components/overlayTouchGuard';
import {
  shareSystemWrappedCard,
  useBackDismissable,
  useWrappedShareResultListener,
} from '../../../shared/hooks/useAndroidBackHandler';
import { formatString, STRINGS } from '../../../shared/locales';
import {
  formatLongDuration,
  getWrappedSummary,
  type WrappedPeriod,
} from '../../../shared/services/analytics';
import type { AchievementProgress } from '../../../shared/types/immersion';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import { RARITY_META } from '../../profile/logic/achievements';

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
  const [shareNotice, setShareNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const period: WrappedPeriod = initialPeriod;

  useEffect(() => {
    if (open) {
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
  const totalDurationLabel = formatLongDuration(summary.totalMinutes);
  const monthlyHighlight =
    period === 'monthly'
      ? formatString(STRINGS.stats.wrapped.monthlyAvgHighlight, {
          duration: formatLongDuration(summary.avgDailyMinutes),
        })
      : '';
  const pillColor = period === 'monthly' ? '#C084FC' : summary.topLanguageColor;

  const handleShare = () => {
    const payload = JSON.stringify({
      period,
      periodLabel: summary.periodLabel,
      dateRangeLabel: summary.dateRangeLabel,
      totalDuration: totalDurationLabel,
      monthlyHighlight,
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
        </view>

        {/* Live Share Card Preview */}
        <view className={`WrappedPreview WrappedPreview--${period}`}>
          <view className="WrappedPreview__topRow">
            <view className="WrappedPreview__brandRow">
              <view className="WrappedPreview__logo">
                <image src={logoK} mode="aspectFill" className="WrappedPreview__logoImg" />
              </view>
              <text className="WrappedPreview__brand">{STRINGS.stats.ui.kotolog}</text>
            </view>
            <view
              className="WrappedPreview__pillBox"
              style={{ borderColor: pillColor, backgroundColor: `${pillColor}22` }}
            >
              <text className="WrappedPreview__pill" style={{ color: pillColor }}>
                {summary.periodLabel}
              </text>
            </view>
          </view>

          {/* Clean Editorial Identity Block */}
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
            <text className="WrappedPreview__heroValue">{totalDurationLabel}</text>
            <text className="WrappedPreview__sessions" style={{ color: pillColor }}>
              {formatString(STRINGS.stats.wrapped.sessionsRecorded, {
                count: summary.totalSessions,
              })}
            </text>
            {monthlyHighlight.length > 0 && (
              <text className="WrappedPreview__monthlyHighlight">{monthlyHighlight}</text>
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
