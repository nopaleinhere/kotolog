import { ProgressBar } from '../components/ProgressBar';
import { REFOLD_MILESTONES } from '../constants/immersion';
import {
  formatDuration,
  getCategoryBreakdown,
  getHabitStats,
  getLast7DaysSummary,
  getLocalDateKey,
  getMediaBreakdown,
  getNextMilestone,
  getTotalMinutes,
} from '../services/analytics';
import type { KotoLogStore } from '../state/useKotoLogStore';

interface StatsScreenProps {
  store: KotoLogStore;
}

const HEATMAP_LEVEL_BG: Record<0 | 1 | 2 | 3, string> = {
  0: 'rgba(148, 163, 184, 0.12)',
  1: 'rgba(56, 189, 248, 0.3)',
  2: '#38BDF8',
  3: '#34D399',
};

export function StatsScreen({ store }: StatsScreenProps) {
  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);
  const totalMinutes = getTotalMinutes(store.logs);
  const breakdown = getCategoryBreakdown(store.logs);
  const mediaBreakdown = getMediaBreakdown(store.logs);
  const last7Days = getLast7DaysSummary(store.logs, todayKey);
  const habit = getHabitStats(store.logs, todayKey, store.dailyGoalMinutes);
  const milestone = getNextMilestone(totalMinutes);
  const maxDayMinutes = Math.max(store.dailyGoalMinutes, ...last7Days.map((d) => d.minutes));

  const heatmapWeeks = [
    habit.heatmap28d.slice(0, 7),
    habit.heatmap28d.slice(7, 14),
    habit.heatmap28d.slice(14, 21),
    habit.heatmap28d.slice(21, 28),
  ];

  const trendText =
    habit.avgMinutes7d > habit.avgMinutes30d
      ? 'Naik dibanding rata-rata 30 hari'
      : habit.avgMinutes7d < habit.avgMinutes30d
        ? 'Turun dibanding rata-rata 30 hari'
        : 'Stabil dibanding rata-rata 30 hari';

  const topMedia = mediaBreakdown[0] ?? null;

  return (
    <scroll-view scroll-orientation="vertical" className="ScreenScroll">
      <view className="ScreenContent">
        {/* Ringkasan Statistik Habit (2x2 Grid) */}
        <view className="MetricGrid">
          <view className="Card MetricCard">
            <text className="CardLabel">Streak Aktif</text>
            <text className="MetricValue">{`${habit.currentStreak} hari`}</text>
            <text className="MutedText">
              {habit.loggedToday ? 'Sudah imersi hari ini' : 'Belum catat hari ini'}
            </text>
          </view>
          <view className="Card MetricCard">
            <text className="CardLabel">Rekor Streak</text>
            <text className="MetricValue">{`${habit.longestStreak} hari`}</text>
            <text className="MutedText">{`${habit.totalActiveDays} total hari aktif`}</text>
          </view>
        </view>

        <view className="MetricGrid">
          <view className="Card MetricCard">
            <text className="CardLabel">Konsistensi 30 Hari</text>
            <text className="MetricValue">{`${habit.consistencyRate30d}%`}</text>
            <text className="MutedText">{`${habit.activeDays30d}/30 hari aktif`}</text>
          </view>
          <view className="Card MetricCard">
            <text className="CardLabel">Target Tercapai</text>
            <text className="MetricValue">{`${habit.goalHitDays30d} hari`}</text>
            <text className="MutedText">{`${habit.goalHitRate30d}% dalam 30 hari`}</text>
          </view>
        </view>

        {/* Peta Kebiasaan 28 Hari (Habit Heatmap) */}
        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">Peta Habit 28 Hari</text>
            <text className="AccentText">{`${habit.activeDays7d}/7 minggu ini`}</text>
          </view>
          <text className="MutedText">
            {`4 minggu terakhir • Target harian ${formatDuration(store.dailyGoalMinutes)}`}
          </text>
          <view className="HeatmapGrid">
            {heatmapWeeks.map((week, wIdx) => (
              <view key={wIdx} className="HeatmapRow">
                {week.map((cell) => (
                  <view
                    key={cell.dateKey}
                    className={cell.isToday ? 'HeatmapCell HeatmapCell--today' : 'HeatmapCell'}
                    style={{ backgroundColor: HEATMAP_LEVEL_BG[cell.level] }}
                  >
                    <text
                      className={
                        cell.level >= 2 ? 'HeatmapCell__text HeatmapCell__text--dark' : 'HeatmapCell__text'
                      }
                    >
                      {String(cell.dayNumber)}
                    </text>
                  </view>
                ))}
              </view>
            ))}
          </view>
          <view className="HeatmapLegend">
            <text className="MutedText">Kosong</text>
            <view className="HeatmapLegend__swatches">
              <view className="HeatmapLegend__dot" style={{ backgroundColor: HEATMAP_LEVEL_BG[0] }} />
              <view className="HeatmapLegend__dot" style={{ backgroundColor: HEATMAP_LEVEL_BG[1] }} />
              <view className="HeatmapLegend__dot" style={{ backgroundColor: HEATMAP_LEVEL_BG[2] }} />
              <view className="HeatmapLegend__dot" style={{ backgroundColor: HEATMAP_LEVEL_BG[3] }} />
            </view>
            <text className="MutedText">Target Tercapai</text>
          </view>
        </view>

        {/* Insight Kebiasaan Lengkap */}
        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">Insight Habit</text>
            <text className="AccentText">{`${store.logs.length} sesi`}</text>
          </view>
          <view className="InsightList">
            <view className="InsightRow">
              <view className="InsightRow__left">
                <text className="InsightRow__label">Rata-rata Harian (7h / 30h)</text>
                <text className="MutedText">{trendText}</text>
              </view>
              <text className="InsightRow__value">
                {`${formatDuration(habit.avgMinutes7d)} / ${formatDuration(habit.avgMinutes30d)}`}
              </text>
            </view>

            <view className="InsightRow">
              <view className="InsightRow__left">
                <text className="InsightRow__label">Rata-rata per Sesi</text>
                <text className="MutedText">Durasi efektif setiap sesi</text>
              </view>
              <text className="InsightRow__value">{formatDuration(habit.avgSessionMinutes)}</text>
            </view>

            <view className="InsightRow">
              <view className="InsightRow__left">
                <text className="InsightRow__label">Hari Paling Produktif</text>
                <text className="MutedText">Rata-rata tertinggi per hari</text>
              </view>
              <text className="InsightRow__value">
                {habit.bestWeekdayLabel
                  ? `${habit.bestWeekdayLabel} (${formatDuration(habit.bestWeekdayAvgMinutes)})`
                  : '-'}
              </text>
            </view>

            <view className="InsightRow">
              <view className="InsightRow__left">
                <text className="InsightRow__label">Rekor Harian Tertinggi</text>
                <text className="MutedText">{habit.bestDayDateKey ?? 'Belum ada data'}</text>
              </view>
              <text className="InsightRow__value">
                {habit.bestDayMinutes > 0 ? formatDuration(habit.bestDayMinutes) : '-'}
              </text>
            </view>

            <view className="InsightRow">
              <view className="InsightRow__left">
                <text className="InsightRow__label">Media Favorit</text>
                <text className="MutedText">
                  {topMedia ? `${topMedia.sessions} sesi (${topMedia.percentage}%)` : 'Belum ada data'}
                </text>
              </view>
              <text className="InsightRow__value">
                {topMedia ? `${topMedia.label} • ${formatDuration(topMedia.minutes)}` : '-'}
              </text>
            </view>
          </view>
        </view>

        {/* 7 Hari Terakhir */}
        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">7 Hari Terakhir</text>
            <text className="AccentText">
              {`${formatDuration(habit.totalMinutes7d)} • ${habit.goalHitDays7d}/7 target`}
            </text>
          </view>
          <view className="BarChart">
            {last7Days.map((day) => {
              const barHeightPx =
                maxDayMinutes > 0 && day.minutes > 0
                  ? Math.max(8, Math.round((day.minutes / maxDayMinutes) * 96))
                  : 4;
              return (
                <view key={day.dateKey} className="BarChart__col">
                  <text className="BarChart__value">
                    {day.minutes > 0 ? `${day.minutes}m` : '-'}
                  </text>
                  <view className="BarChart__track">
                    <view
                      className="BarChart__bar"
                      style={{
                        height: `${barHeightPx}px`,
                        backgroundColor:
                          day.minutes >= store.dailyGoalMinutes
                            ? '#34D399'
                            : day.minutes > 0
                              ? '#38BDF8'
                              : 'rgba(148, 163, 184, 0.2)',
                      }}
                    />
                  </view>
                  <text className="BarChart__label">{day.shortLabel}</text>
                </view>
              );
            })}
          </view>
        </view>

        {/* Distribusi Kategori */}
        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">Distribusi Kategori</text>
            <text className="AccentText">{formatDuration(totalMinutes)}</text>
          </view>
          <view className="BreakdownList">
            {breakdown.map((item) => (
              <view key={item.category} className="BreakdownItem">
                <view className="RowBetween">
                  <text className="BreakdownItem__label">{item.label}</text>
                  <text className="MutedText">
                    {`${formatDuration(item.minutes)} • ${item.sessions} sesi (${item.percentage}%)`}
                  </text>
                </view>
                <ProgressBar percentage={item.percentage} color={item.color} />
              </view>
            ))}
          </view>
        </view>

        {/* Distribusi Media */}
        {mediaBreakdown.length > 0 && (
          <view className="Card">
            <view className="RowBetween">
              <text className="SectionTitle">Distribusi Media</text>
              <text className="AccentText">{`${mediaBreakdown.length} jenis`}</text>
            </view>
            <view className="BreakdownList">
              {mediaBreakdown.map((item) => (
                <view key={item.media} className="BreakdownItem">
                  <view className="RowBetween">
                    <text className="BreakdownItem__label">{item.label}</text>
                    <text className="MutedText">
                      {`${formatDuration(item.minutes)} • ${item.sessions} sesi (${item.percentage}%)`}
                    </text>
                  </view>
                  <ProgressBar percentage={item.percentage} color="#38BDF8" />
                </view>
              ))}
            </view>
          </view>
        )}

        {/* Refold Milestones */}
        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">Refold Milestones</text>
            <text className="AccentText">
              {`${milestone.completedCount}/${REFOLD_MILESTONES.length} tercapai`}
            </text>
          </view>
          <view className="MilestoneList">
            {REFOLD_MILESTONES.map((item) => {
              const reached = totalMinutes >= item.hours * 60;
              return (
                <view key={item.hours} className="MilestoneRow">
                  <view className="MilestoneRow__left">
                    <text className={reached ? 'MilestoneTitle MilestoneTitle--done' : 'MilestoneTitle'}>
                      {`${item.hours}j — ${item.title}`}
                    </text>
                    <text className="MutedText">{item.stage}</text>
                  </view>
                  <text className={reached ? 'MilestoneStatus MilestoneStatus--done' : 'MilestoneStatus'}>
                    {reached ? 'Tercapai' : 'Aktif'}
                  </text>
                </view>
              );
            })}
          </view>
        </view>
      </view>
    </scroll-view>
  );
}
