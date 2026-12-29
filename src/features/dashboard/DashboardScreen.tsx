import { useState } from '@lynx-js/react';

import { ChallengeSprintCard } from './ChallengeSprintCard';
import { MissionsAndShadowingModal } from './MissionsAndShadowingModal';
import { ProgressBar } from '../../shared/components/ProgressBar';
import { resolveCategoryMeta, resolveMediaMeta } from '../catalogs/catalogManager';
import { getDailyMissionProgress } from './missionsAndShadowing';
import {
  filterLogsByLanguage,
  formatDuration,
  formatLogClockTime,
  formatReadableDate,
  getLocalDateKey,
  getNextMilestone,
  getTodayMinutes,
  getTotalMinutes,
} from '../../shared/services/analytics';
import type { KotoLogStore } from '../../state/useKotoLogStore';
import type { TabId } from '../../shared/types/immersion';

interface DashboardScreenProps {
  store: KotoLogStore;
  onNavigate: (tab: TabId, trackMode?: 'timer' | 'quick') => void;
  onOpenMediaLibrary?: () => void;
  onOpenPhrasebook?: () => void;
}

export function DashboardScreen({
  store,
  onNavigate,
  onOpenMediaLibrary,
  onOpenPhrasebook,
}: DashboardScreenProps) {
  const [missionsOpen, setMissionsOpen] = useState(false);
  const langLogs = filterLogsByLanguage(store.logs, store.selectedLanguage);
  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);
  const missionProgress = getDailyMissionProgress(
    todayKey,
    store.selectedLanguage,
    store.completedMissionsByDate,
  );
  const todayMinutes = getTodayMinutes(langLogs, todayKey);
  const totalMinutes = getTotalMinutes(langLogs);
  const milestone = getNextMilestone(totalMinutes);
  const dailyPercent = Math.min(100, Math.round((todayMinutes / store.dailyGoalMinutes) * 100));
  const remainingMinutes = Math.max(0, store.dailyGoalMinutes - todayMinutes);
  const recentLogs = langLogs.slice(0, 4);
  const hasActiveTimer = store.isTimerRunning || store.timerSeconds > 0;

  return (
    <scroll-view scroll-orientation="vertical" className="ScreenScroll">
      <view className="ScreenContent">
        <view className="Card HeroCard">
          <view className="RowBetween">
            <text className="CardLabel HeroCard__label">Progres Imersi Hari Ini</text>
            <text
              className={
                dailyPercent >= 100 ? 'CardInfoMeta CardInfoMeta--done' : 'CardInfoMeta'
              }
            >
              {`${dailyPercent}%`}
            </text>
          </view>

          <text className="HeroValue">{formatDuration(todayMinutes)}</text>

          <view className="RowBetween">
            <text className="MutedText">
              {`Target harian: ${formatDuration(store.dailyGoalMinutes)}`}
            </text>
            <text className="MutedText">
              {remainingMinutes === 0
                ? 'Target tercapai!'
                : `Sisa ${formatDuration(remainingMinutes)}`}
            </text>
          </view>

          <view className="SpacerSm" />
          <ProgressBar
            percentage={dailyPercent}
            color={dailyPercent >= 100 ? '#34D399' : '#38BDF8'}
          />
          <view className="SpacerMd" />

          {hasActiveTimer ? (
            <view className="PrimaryButton" bindtap={() => onNavigate('track', 'timer')}>
              <text className="PrimaryButton__text">
                {store.isTimerRunning ? 'Lanjutkan Timer Aktif' : 'Lanjutkan Sesi Dijeda'}
              </text>
            </view>
          ) : (
            <view className="ButtonRow">
              <view
                className="PrimaryButton ButtonFlex"
                bindtap={() => onNavigate('track', 'timer')}
              >
                <text className="PrimaryButton__text">+ Mulai Timer</text>
              </view>
              <view
                className="SecondaryButton"
                bindtap={() => onNavigate('track', 'quick')}
              >
                <text className="SecondaryButton__text">Catat Cepat</text>
              </view>
            </view>
          )}
        </view>

        <view className="MetricGrid">
          <view className="Card MetricCard">
            <text className="CardLabel">Total Waktu Imersi</text>
            <text className="MetricValue">{formatDuration(totalMinutes)}</text>
            <text className="MutedText">{`${langLogs.length} sesi selesai`}</text>
          </view>
          <view className="Card MetricCard">
            <text className="CardLabel">Tahap Refold</text>
            <text className="MetricValue">{`${milestone.currentHours} / ${milestone.next.hours}j`}</text>
            <text className="MutedText">{milestone.next.stage}</text>
          </view>
        </view>

        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">Sesi Terbaru</text>
            {langLogs.length > 0 && (
              <view bindtap={() => onNavigate('history')}>
                <text className="LinkText">Lihat Semua</text>
              </view>
            )}
          </view>

          {recentLogs.length === 0 ? (
            <view className="EmptyState EmptyState--card">
              <text className="EmptyTitle">Belum ada sesi imersi</text>
              <text className="EmptyState__desc">
                Mulai sesi pertamamu lewat tombol Mulai Timer atau Catat Cepat di atas.
              </text>
            </view>
          ) : (
            <view className="HistorySessionList">
              {recentLogs.map((log) => {
                const catMeta = resolveCategoryMeta(log.category, store.refoldCategories);
                const mediaLabel = resolveMediaMeta(log.media, store.mediaTypes).label;
                const hasCustomTitle = Boolean(log.title && log.title.trim().length > 0);
                const displayTitle = hasCustomTitle
                  ? (log.title?.trim() ?? mediaLabel)
                  : `${catMeta.label} — ${mediaLabel}`;

                const metaParts: string[] = [
                  log.dateKey === todayKey
                    ? formatLogClockTime(log.createdAt)
                    : formatReadableDate(log.dateKey, todayKey),
                ];
                if (hasCustomTitle) {
                  metaParts.push(catMeta.shortLabel);
                  metaParts.push(mediaLabel);
                }
                if (log.activity && log.activity.trim().length > 0) {
                  metaParts.push(log.activity.trim());
                }

                return (
                  <view key={log.id} className="HistorySessionItem">
                    <view
                      className="HistorySessionItem__accent"
                      style={{ backgroundColor: catMeta.color }}
                    />
                    <view className="HistorySessionItem__body">
                      <view className="HistorySessionItem__mainRow">
                        <view className="HistorySessionItem__info">
                          <text className="HistorySessionItem__title">{displayTitle}</text>
                          <text className="HistorySessionItem__sub">{metaParts.join(' • ')}</text>
                        </view>
                        <text className="HistorySessionItem__duration">
                          {formatDuration(log.durationMinutes)}
                        </text>
                      </view>
                    </view>
                  </view>
                );
              })}
            </view>
          )}
        </view>

        {/* Quick Hub: Pustaka Konten & Bank Kalimat (KTL-027 & KTL-029) */}
        <view className="MetricGrid HubGrid">
          <view
            className="Card HubCard"
            data-testid="open-media-library-btn"
            bindtap={() => onOpenMediaLibrary?.()}
          >
            <view className="RowBetween">
              <text className="CardLabel">Pustaka Konten</text>
              <text className="HubCard__arrow">›</text>
            </view>
            <text className="HubCard__value">
              {`${store.mediaLibrary.filter((it) => it.status === 'ongoing').length} seri`}
            </text>
            <text className="MutedText">Lacak seri &amp; 1-tap timer</text>
          </view>
          <view
            className="Card HubCard"
            data-testid="open-phrasebook-btn"
            bindtap={() => onOpenPhrasebook?.()}
          >
            <view className="RowBetween">
              <text className="CardLabel">Bank Kalimat</text>
              <text className="HubCard__arrow">›</text>
            </view>
            <text className="HubCard__value">{`${store.phrasebook.length} frasa`}</text>
            <text className="MutedText">TTS &amp; batch Anki / CSV</text>
          </view>
        </view>

        {/* Tantangan Bulanan & Immersion Sprint (KTL-038) */}
        <ChallengeSprintCard store={store} todayKey={todayKey} />

        {/* Misi Dunia Nyata & Shadowing Voice Lab (KTL-025) */}
        <view className="Card MissionsTriggerCard" data-testid="missions-trigger-card">
          <view className="RowBetween">
            <view className="MissionsTriggerCard__info">
              <text className="CardLabel">Misi Dunia Nyata & Voice Lab</text>
              <text className="MutedText">
                {`${missionProgress.completedCount}/${missionProgress.totalCount} misi hari ini selesai • Rekam shadowing lokal`}
              </text>
            </view>
            <text
              className={
                missionProgress.percent >= 100 ? 'CardInfoMeta CardInfoMeta--done' : 'CardInfoMeta'
              }
            >
              {`${missionProgress.percent}%`}
            </text>
          </view>
          <ProgressBar
            percentage={missionProgress.percent}
            color={missionProgress.percent >= 100 ? '#34D399' : '#38BDF8'}
          />
          <view
            data-testid="open-missions-btn"
            className="SecondaryButton MissionsTriggerCard__btn"
            bindtap={() => setMissionsOpen(true)}
          >
            <text className="SecondaryButton__text">Buka Misi & Lab</text>
          </view>
        </view>
      </view>

      <MissionsAndShadowingModal
        visible={missionsOpen}
        store={store}
        dateKey={todayKey}
        onClose={() => setMissionsOpen(false)}
      />
    </scroll-view>
  );
}
