import { CategoryBadge } from '../components/CategoryBadge';
import { ProgressBar } from '../components/ProgressBar';
import { MEDIA_MAP } from '../constants/immersion';
import {
  formatDuration,
  getCurrentStreak,
  getLocalDateKey,
  getNextMilestone,
  getTodayMinutes,
  getTotalMinutes,
} from '../services/analytics';
import type { KotoLogStore } from '../state/useKotoLogStore';
import type { TabId } from '../types/immersion';

interface DashboardScreenProps {
  store: KotoLogStore;
  onNavigate: (tab: TabId) => void;
}

export function DashboardScreen({ store, onNavigate }: DashboardScreenProps) {
  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);
  const todayMinutes = getTodayMinutes(store.logs, todayKey);
  const totalMinutes = getTotalMinutes(store.logs);
  const streak = getCurrentStreak(store.logs, todayKey);
  const milestone = getNextMilestone(totalMinutes);
  const dailyPercent = Math.min(100, Math.round((todayMinutes / store.dailyGoalMinutes) * 100));
  const recentLogs = store.logs.slice(0, 3);

  return (
    <scroll-view scroll-orientation="vertical" className="ScreenScroll">
      <view className="ScreenContent">
        <view className="Card HeroCard">
          <view className="RowBetween">
            <text className="CardLabel">Imersi Hari Ini</text>
            <text className="AccentText">{`${dailyPercent}%`}</text>
          </view>
          <text className="HeroValue">{formatDuration(todayMinutes)}</text>
          <text className="MutedText">
            {`Target harian: ${formatDuration(store.dailyGoalMinutes)}`}
          </text>
          <view className="SpacerSm" />
          <ProgressBar
            percentage={dailyPercent}
            color={dailyPercent >= 100 ? '#34D399' : '#38BDF8'}
          />
          <view className="SpacerMd" />
          <view className="PrimaryButton" bindtap={() => onNavigate('track')}>
            <text className="PrimaryButton__text">
              {store.isTimerRunning ? 'Lanjutkan Timer Aktif' : '+ Mulai Sesi Imersi'}
            </text>
          </view>
        </view>

        <view className="MetricGrid">
          <view className="Card MetricCard">
            <text className="CardLabel">Streak</text>
            <text className="MetricValue">{`${streak} hari`}</text>
            <text className="MutedText">Konsistensi harian</text>
          </view>
          <view className="Card MetricCard">
            <text className="CardLabel">Total Kumulatif</text>
            <text className="MetricValue">{formatDuration(totalMinutes)}</text>
            <text className="MutedText">{`${store.logs.length} sesi tercatat`}</text>
          </view>
        </view>

        <view className="Card">
          <view className="RowBetween">
            <text className="CardLabel">{`Milestone Berikutnya (${milestone.next.stage})`}</text>
            <text className="AccentText">{`${milestone.currentHours} / ${milestone.next.hours} jam`}</text>
          </view>
          <text className="SectionTitle">{milestone.next.title}</text>
          <view className="SpacerSm" />
          <ProgressBar percentage={milestone.percentage} color="#818CF8" />
        </view>

        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">Sesi Terbaru</text>
            {store.logs.length > 0 && (
              <view bindtap={() => onNavigate('history')}>
                <text className="LinkText">Lihat Semua</text>
              </view>
            )}
          </view>
          {recentLogs.length === 0 ? (
            <view className="EmptyState EmptyState--card">
              <text className="EmptyTitle">Belum ada sesi imersi</text>
              <text className="EmptyState__desc">
                Catat sesi pertama lewat Live Timer atau Quick Log untuk mulai membangun streak.
              </text>
            </view>
          ) : (
            <view className="LogList">
              {recentLogs.map((log) => (
                <view key={log.id} className="LogRow">
                  <view className="LogRow__left">
                    <CategoryBadge category={log.category} compact />
                    <text className="LogRow__media">{MEDIA_MAP[log.media].label}</text>
                  </view>
                  <text className="LogRow__duration">{formatDuration(log.durationMinutes)}</text>
                </view>
              ))}
            </view>
          )}
        </view>
      </view>
    </scroll-view>
  );
}
