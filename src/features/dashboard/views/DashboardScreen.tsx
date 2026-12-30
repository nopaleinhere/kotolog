import { useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { ChallengeSprintCard } from '../components/ChallengeSprintCard';
import { RoutinePlannerCard } from '../components/RoutinePlannerCard';
import { MissionsAndShadowingModal } from '../components/MissionsAndShadowingModal';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { resolveCategoryMeta, resolveMediaMeta } from '../../catalogs/logic/catalogManager';
import { getDailyMissionProgress } from '../logic/missionsAndShadowing';
import { formatString, STRINGS } from '../../../shared/locales';
import {
  filterLogsByLanguage,
  formatDuration,
  formatLogClockTime,
  formatReadableDate,
  getLocalDateKey,
  getNextMilestone,
  getTodayMinutes,
  getTotalMinutes,
} from '../../../shared/services/analytics';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { TabId } from '../../../shared/types/immersion';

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
            <text className="CardLabel HeroCard__label">{STRINGS.dashboard.hero.label}</text>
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
              {formatString(STRINGS.dashboard.hero.dailyTarget, {
                duration: formatDuration(store.dailyGoalMinutes),
              })}
            </text>
            <text className="MutedText">
              {remainingMinutes === 0
                ? STRINGS.dashboard.hero.targetReached
                : formatString(STRINGS.dashboard.hero.remaining, {
                    duration: formatDuration(remainingMinutes),
                  })}
            </text>
          </view>

          <view className="SpacerSm" />
          <ProgressBar
            percentage={dailyPercent}
            color={dailyPercent >= 100 ? '#34D399' : '#38BDF8'}
          />
          <view className="SpacerMd" />

          {hasActiveTimer ? (
            <AppButton
              variant="primary"
              label={
                store.isTimerRunning
                  ? STRINGS.dashboard.hero.resumeRunning
                  : STRINGS.dashboard.hero.resumePaused
              }
              onPress={() => onNavigate('track', 'timer')}
            />
          ) : (
            <view className="ButtonRow">
              <AppButton
                variant="primary"
                flex
                label={STRINGS.dashboard.hero.startTimer}
                onPress={() => onNavigate('track', 'timer')}
              />
              <AppButton
                variant="secondary"
                label={STRINGS.dashboard.hero.quickLog}
                onPress={() => onNavigate('track', 'quick')}
              />
            </view>
          )}
        </view>

        <view className="MetricGrid">
          <view className="Card MetricCard">
            <text className="CardLabel">{STRINGS.dashboard.metrics.totalTimeLabel}</text>
            <text className="MetricValue">{formatDuration(totalMinutes)}</text>
            <text className="MutedText">
              {formatString(STRINGS.dashboard.metrics.sessionsDone, { count: langLogs.length })}
            </text>
          </view>
          <view className="Card MetricCard">
            <text className="CardLabel">{STRINGS.dashboard.metrics.refoldStageLabel}</text>
            <text className="MetricValue">{`${milestone.currentHours} / ${milestone.next.hours}j`}</text>
            <text className="MutedText">{milestone.next.stage}</text>
          </view>
        </view>

        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">{STRINGS.dashboard.recent.title}</text>
            {langLogs.length > 0 && (
              <view bindtap={() => onNavigate('history')}>
                <text className="LinkText">{STRINGS.common.actions.seeAll}</text>
              </view>
            )}
          </view>

          {recentLogs.length === 0 ? (
            <view className="EmptyState EmptyState--card">
              <text className="EmptyTitle">{STRINGS.dashboard.recent.emptyTitle}</text>
              <text className="EmptyState__desc">{STRINGS.dashboard.recent.emptyDesc}</text>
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
              <text className="CardLabel">{STRINGS.dashboard.hub.libraryTitle}</text>
              <text className="HubCard__arrow">›</text>
            </view>
            <text className="HubCard__value">
              {formatString(STRINGS.dashboard.hub.libraryCount, {
                count: store.mediaLibrary.filter((it) => it.status === 'ongoing').length,
              })}
            </text>
            <text className="MutedText">{STRINGS.dashboard.hub.libraryDesc}</text>
          </view>
          <view
            className="Card HubCard"
            data-testid="open-phrasebook-btn"
            bindtap={() => onOpenPhrasebook?.()}
          >
            <view className="RowBetween">
              <text className="CardLabel">{STRINGS.dashboard.hub.phrasebookTitle}</text>
              <text className="HubCard__arrow">›</text>
            </view>
            <text className="HubCard__value">
              {formatString(STRINGS.dashboard.hub.phrasebookCount, {
                count: store.phrasebook.length,
              })}
            </text>
            <text className="MutedText">{STRINGS.dashboard.hub.phrasebookDesc}</text>
          </view>
        </view>

        {/* Rutinitas Imersi Harian (KTL-051) */}
        <RoutinePlannerCard store={store} todayKey={todayKey} />

        {/* Tantangan Bulanan & Immersion Sprint (KTL-038) */}
        <ChallengeSprintCard store={store} todayKey={todayKey} />

        {/* Misi Dunia Nyata & Shadowing Voice Lab (KTL-025) */}
        <view className="Card MissionsTriggerCard" data-testid="missions-trigger-card">
          <view className="RowBetween">
            <view className="MissionsTriggerCard__info">
              <text className="CardLabel">{STRINGS.dashboard.missions.title}</text>
              <text className="MutedText">
                {formatString(STRINGS.dashboard.missions.progress, {
                  done: missionProgress.completedCount,
                  total: missionProgress.totalCount,
                })}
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
          <AppButton
            variant="secondary"
            className="MissionsTriggerCard__btn"
            testId="open-missions-btn"
            label={STRINGS.dashboard.missions.openBtn}
            onPress={() => setMissionsOpen(true)}
          />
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
