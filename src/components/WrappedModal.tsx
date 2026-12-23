import { useState } from '@lynx-js/react';

import {
  shareSystemWrappedCard,
  useWrappedShareResultListener,
} from '../hooks/useAndroidBackHandler';
import { RARITY_META } from '../services/achievements';
import { formatDuration, getWrappedSummary, type WrappedPeriod } from '../services/analytics';
import type { KotoLogStore } from '../state/useKotoLogStore';
import type { AchievementProgress } from '../types/immersion';

interface WrappedModalProps {
  open: boolean;
  store: KotoLogStore;
  todayKey: string;
  activeTitle: AchievementProgress;
  onClose: () => void;
}

export function WrappedModal({
  open,
  store,
  todayKey,
  activeTitle,
  onClose,
}: WrappedModalProps) {
  const [period, setPeriod] = useState<WrappedPeriod>('weekly');
  const [shareNotice, setShareNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  useWrappedShareResultListener((ok, message) => {
    setShareNotice({
      text: message || (ok ? 'Kartu siap dibagikan.' : 'Gagal membagikan kartu.'),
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
        text: 'Fitur bagikan gambar PNG hanya tersedia pada aplikasi Android.',
        tone: 'error',
      });
    }
  };

  return (
    <view className="ModalBackdrop">
      <view className="WrappedModalCard" data-testid="wrapped-modal">
        <view className="RowBetween">
          <text className="SectionTitle">KotoLog Wrapped</text>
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
              >
                Mingguan
              </text>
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
              >
                Bulanan
              </text>
            </view>
          </view>
        </view>

        {/* Live Share Card Preview */}
        <view className="WrappedPreview">
          <view className="WrappedPreview__topRow">
            <view className="WrappedPreview__brandRow">
              <view className="WrappedPreview__logo">
                <text className="WrappedPreview__logoText">K</text>
              </view>
              <text className="WrappedPreview__brand">KotoLog</text>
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

          {/* Prominent User Showcase */}
          <view className="WrappedPreview__userBox">
            <view
              className="WrappedPreview__avatar"
              style={{ backgroundColor: rarityMeta.color }}
            >
              <text className="WrappedPreview__avatarText">
                {(store.userName || 'K').slice(0, 1).toUpperCase()}
              </text>
            </view>
            <view className="WrappedPreview__userMeta">
              <text className="WrappedPreview__user">{store.userName}</text>
              <view
                className="WrappedPreview__titleBadge"
                style={{ borderColor: rarityMeta.color, backgroundColor: `${rarityMeta.color}24` }}
              >
                <text className="WrappedPreview__title" style={{ color: rarityMeta.color }}>
                  {`✦ ${displayTitle}`}
                </text>
              </view>
            </view>
          </view>

          <view className="WrappedPreview__datePill">
            <text className="WrappedPreview__date">{summary.dateRangeLabel}</text>
          </view>

          <view className="WrappedPreview__hero">
            <text className="WrappedPreview__heroLabel">TOTAL IMERSI</text>
            <text className="WrappedPreview__heroValue">{formatDuration(summary.totalMinutes)}</text>
            <text className="WrappedPreview__sessions" style={{ color: summary.topLanguageColor }}>
              {`${summary.totalSessions} sesi tercatat`}
            </text>
          </view>

          <view className="WrappedPreview__grid">
            <view className="WrappedPreview__tile">
              <text className="WrappedPreview__tileLabel">STREAK</text>
              <text className="WrappedPreview__tileVal" style={{ color: '#FBBF24' }}>
                {`${summary.currentStreak} hari`}
              </text>
            </view>
            <view className="WrappedPreview__tile">
              <text className="WrappedPreview__tileLabel">HARI AKTIF</text>
              <text className="WrappedPreview__tileVal" style={{ color: '#34D399' }}>
                {`${summary.activeDays} hari`}
              </text>
            </view>
          </view>
          <view className="WrappedPreview__grid">
            <view className="WrappedPreview__tile">
              <text className="WrappedPreview__tileLabel">BAHASA</text>
              <text className="WrappedPreview__tileVal" style={{ color: summary.topLanguageColor }}>
                {summary.topLanguageLabel}
              </text>
            </view>
            <view className="WrappedPreview__tile">
              <text className="WrappedPreview__tileLabel">MEDIA</text>
              <text className="WrappedPreview__tileVal">{summary.topMediaLabel}</text>
            </view>
          </view>

          <view className="WrappedPreview__footer">
            <text className="WrappedPreview__watermark">
              {"It's "}
              <text className="WrappedPreview__watermarkBold">Sedate</text>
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
          <view
            data-testid="wrapped-close-btn"
            className="SecondaryButton ButtonFlex"
            bindtap={onClose}
          >
            <text className="SecondaryButton__text">Tutup</text>
          </view>
          <view
            data-testid="wrapped-share-btn"
            className="PrimaryButton ButtonFlex"
            bindtap={handleShare}
          >
            <text className="PrimaryButton__text">Bagikan PNG</text>
          </view>
        </view>
      </view>
    </view>
  );
}
