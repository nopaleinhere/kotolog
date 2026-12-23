import { useState } from '@lynx-js/react';

import { Icon } from '../components/Icon';
import { ProgressBar } from '../components/ProgressBar';
import { RuleInfoButton, RuleInfoDialog } from '../components/RuleInfoDialog';
import { REFOLD_MILESTONES } from '../constants/immersion';
import {
  formatDuration,
  getCategoryBreakdown,
  getComprehensionPulse,
  getHabitStats,
  getLanguageBreakdown,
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
  const [showRuleInfo, setShowRuleInfo] = useState(false);
  const [pulseScope, setPulseScope] = useState<'active' | 'all'>('active');
  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);
  const totalMinutes = getTotalMinutes(store.logs);
  const languageBreakdown = getLanguageBreakdown(store.logs);
  const categoryBreakdown = getCategoryBreakdown(store.logs);
  const activeCategories = categoryBreakdown.filter((item) => item.minutes > 0);
  const mediaBreakdown = getMediaBreakdown(store.logs);
  const last7Days = getLast7DaysSummary(store.logs, todayKey);
  const habit = getHabitStats(store.logs, todayKey, store.dailyGoalMinutes);
  const milestone = getNextMilestone(totalMinutes);
  const maxDayMinutes = Math.max(store.dailyGoalMinutes, ...last7Days.map((d) => d.minutes));
  const comprehensionPulse = getComprehensionPulse(
    store.logs,
    pulseScope === 'active' ? store.selectedLanguage : undefined,
  );

  const heatmapWeeks = [
    habit.heatmap28d.slice(0, 7),
    habit.heatmap28d.slice(7, 14),
    habit.heatmap28d.slice(14, 21),
    habit.heatmap28d.slice(21, 28),
  ];

  const streakLit = habit.currentStreak > 0;

  return (
    <scroll-view scroll-orientation="vertical" className="ScreenScroll">
      <view className="ScreenContent">
        {/* Streak Hero Card */}
        <view className={streakLit ? 'Card StatsStreakHero StatsStreakHero--lit' : 'Card StatsStreakHero'}>
          <view className="StatsStreakHero__top">
            <view className="StatsStreakHero__left">
              <view
                className={
                  streakLit
                    ? 'StatsStreakHero__flameBox StatsStreakHero__flameBox--lit'
                    : 'StatsStreakHero__flameBox'
                }
              >
                <Icon name="flame" size={24} color={streakLit ? '#fbbf24' : '#94a3b8'} />
              </view>
              <view className="StatsStreakHero__main">
                <view className="RuleLabelRow">
                  <text className="CardLabel">Streak Imersi</text>
                  <RuleInfoButton
                    testId="stats-rule-info-btn"
                    onPress={() => setShowRuleInfo(true)}
                  />
                </view>
                <text className="StatsStreakHero__value">{`${habit.currentStreak} hari`}</text>
              </view>
            </view>

            <view
              className={
                habit.loggedToday
                  ? 'StatsStreakStatus StatsStreakStatus--done'
                  : 'StatsStreakStatus'
              }
            >
              <text
                className={
                  habit.loggedToday
                    ? 'StatsStreakStatus__text StatsStreakStatus__text--done'
                    : 'StatsStreakStatus__text'
                }
              >
                {habit.loggedToday ? 'Hari ini tercatat' : 'Belum imersi hari ini'}
              </text>
            </view>
          </view>

          <view className="StatsStreakHero__pills">
            <view className="StatsMiniStat">
              <text className="StatsMiniStat__label">Rekor Terbaik</text>
              <text className="StatsMiniStat__value">{`${habit.longestStreak} hari`}</text>
            </view>
            <view className="StatsMiniStat">
              <text className="StatsMiniStat__label">Hari Aktif</text>
              <text className="StatsMiniStat__value">{`${habit.totalActiveDays} hari`}</text>
            </view>
            <view className="StatsMiniStat">
              <text className="StatsMiniStat__label">Konsistensi</text>
              <text className="StatsMiniStat__value">{`${habit.consistencyRate30d}%`}</text>
            </view>
          </view>
        </view>

        {/* Ringkasan Global Lintas Bahasa */}
        <view className="MetricGrid">
          <view className="Card MetricCard">
            <text className="CardLabel">Total Lintas Bahasa</text>
            <text className="MetricValue">{formatDuration(totalMinutes)}</text>
            <text className="MutedText">{`${store.logs.length} total sesi`}</text>
          </view>
          <view className="Card MetricCard">
            <text className="CardLabel">Rata-rata Harian</text>
            <text className="MetricValue">{formatDuration(habit.avgMinutes7d)}</text>
            <text className="MutedText">Dalam 7 hari terakhir</text>
          </view>
        </view>

        {/* Distribusi Bahasa (Global dengan Bendera) */}
        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">Distribusi Bahasa</text>
            <text className="AccentText">
              {languageBreakdown.length > 0
                ? `${languageBreakdown.length} bahasa dipelajari`
                : 'Semua bahasa'}
            </text>
          </view>

          {languageBreakdown.length === 0 ? (
            <text className="MutedText StatsEmptyNote">
              Belum ada data sesi. Waktu imersi dari semua bahasa akan terakumulasi di sini.
            </text>
          ) : (
            <view className="BreakdownList">
              {languageBreakdown.map((item) => (
                <view key={item.language} className="BreakdownItem">
                  <view className="RowBetween">
                    <view className="LangBreakdownLeft">
                      <image src={item.flag} mode="aspectFit" className="LangBreakdownFlag" />
                      <text className="BreakdownItem__label">{item.label}</text>
                    </view>
                    <text className="MutedText">
                      {`${formatDuration(item.minutes)} • ${item.sessions} sesi (${item.percentage}%)`}
                    </text>
                  </view>
                  <ProgressBar percentage={item.percentage} color={item.color} />
                </view>
              ))}
            </view>
          )}
        </view>

        {/* Grafik 7 Hari Terakhir */}
        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">Grafik 7 Hari Terakhir</text>
            <text className="AccentText">{`Total ${formatDuration(habit.totalMinutes7d)}`}</text>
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
                    {day.minutes > 0 ? formatDuration(day.minutes) : '-'}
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

        {/* Kalender Habit 28 Hari */}
        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">Kalender Habit 28 Hari</text>
            <text className="AccentText">{`${habit.goalHitDays30d} hari capai target`}</text>
          </view>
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
                        cell.level >= 2
                          ? 'HeatmapCell__text HeatmapCell__text--dark'
                          : 'HeatmapCell__text'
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
            <text className="MutedText">Target tercapai</text>
          </view>
        </view>

        {/* Distribusi Kategori Refold */}
        <view className="Card" data-testid="comprehension-pulse-card">
          <view className="RowBetween">
            <text className="SectionTitle">Comprehension Pulse</text>
            <view className="PulseScopeToggle">
              <view
                data-testid="pulse-scope-active"
                className={
                  pulseScope === 'active'
                    ? 'PulseScopeToggle__item PulseScopeToggle__item--active'
                    : 'PulseScopeToggle__item'
                }
                bindtap={() => setPulseScope('active')}
              >
                <text
                  className={
                    pulseScope === 'active'
                      ? 'PulseScopeToggle__text PulseScopeToggle__text--active'
                      : 'PulseScopeToggle__text'
                  }
                >
                  Bahasa Aktif
                </text>
              </view>
              <view
                data-testid="pulse-scope-all"
                className={
                  pulseScope === 'all'
                    ? 'PulseScopeToggle__item PulseScopeToggle__item--active'
                    : 'PulseScopeToggle__item'
                }
                bindtap={() => setPulseScope('all')}
              >
                <text
                  className={
                    pulseScope === 'all'
                      ? 'PulseScopeToggle__text PulseScopeToggle__text--active'
                      : 'PulseScopeToggle__text'
                  }
                >
                  Semua
                </text>
              </view>
            </view>
          </view>

          {comprehensionPulse.ratedSessions === 0 ? (
            <text className="MutedText StatsEmptyNote">
              Belum ada rating pemahaman. Pilih skor pemahaman (20%–100%) saat mencatat sesi untuk melihat tren perkembangan.
            </text>
          ) : (
            <>
              <view className="PulseSummaryRow">
                <view>
                  <text className="CardLabel">Rata-rata Pemahaman</text>
                  <text className="MetricValue">{`${comprehensionPulse.avgPercent}%`}</text>
                  <text className="MutedText">{`${comprehensionPulse.ratedSessions} sesi dinilai`}</text>
                </view>
                {comprehensionPulse.deltaPercent !== null && (
                  <view
                    className={
                      comprehensionPulse.deltaPercent > 0
                        ? 'PulseDeltaBadge PulseDeltaBadge--up'
                        : comprehensionPulse.deltaPercent < 0
                          ? 'PulseDeltaBadge PulseDeltaBadge--down'
                          : 'PulseDeltaBadge'
                    }
                  >
                    <text
                      className={
                        comprehensionPulse.deltaPercent > 0
                          ? 'PulseDeltaBadge__text PulseDeltaBadge__text--up'
                          : comprehensionPulse.deltaPercent < 0
                            ? 'PulseDeltaBadge__text PulseDeltaBadge__text--down'
                            : 'PulseDeltaBadge__text'
                      }
                    >
                      {comprehensionPulse.deltaPercent > 0
                        ? `+${comprehensionPulse.deltaPercent}%`
                        : comprehensionPulse.deltaPercent < 0
                          ? `${comprehensionPulse.deltaPercent}%`
                          : 'Stabil'}
                    </text>
                  </view>
                )}
              </view>

              <view className="PulseChart">
                {comprehensionPulse.recentTrend.map((point) => {
                  const barHeightPx = Math.max(8, Math.round((point.avgPercent / 100) * 80));
                  return (
                    <view key={point.dateKey} className="PulseChart__col">
                      <text className="BarChart__value">{`${point.avgPercent}%`}</text>
                      <view className="PulseChart__track">
                        <view
                          className="PulseBar"
                          style={{
                            height: `${barHeightPx}px`,
                            backgroundColor: point.color,
                          }}
                        />
                      </view>
                      <text className="BarChart__label">{point.shortLabel}</text>
                    </view>
                  );
                })}
              </view>

              {comprehensionPulse.byMedia.length > 0 && (
                <view className="BreakdownList">
                  {comprehensionPulse.byMedia.map((item) => (
                    <view key={item.media} className="BreakdownItem">
                      <view className="RowBetween">
                        <text className="BreakdownItem__label">{item.label}</text>
                        <text className="MutedText">{`${item.avgPercent}% • ${item.sessions} sesi`}</text>
                      </view>
                      <ProgressBar percentage={item.avgPercent} color={item.color} />
                    </view>
                  ))}
                </view>
              )}
            </>
          )}
        </view>

        {/* Distribusi Kategori Refold */}
        <view className="Card">
          <view className="RowBetween">
            <text className="SectionTitle">Distribusi Kategori Refold</text>
            <text className="AccentText">
              {activeCategories.length > 0 ? `${activeCategories.length} kategori` : 'Belum ada'}
            </text>
          </view>
          {activeCategories.length === 0 ? (
            <text className="MutedText StatsEmptyNote">
              Rincian kategori Refold akan tampil setelah kamu mencatat sesi imersi.
            </text>
          ) : (
            <view className="BreakdownList">
              {activeCategories.map((item) => (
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
          )}
        </view>

        {/* Distribusi Media */}
        {mediaBreakdown.length > 0 && (
          <view className="Card">
            <view className="RowBetween">
              <text className="SectionTitle">Distribusi Jenis Media</text>
              <text className="AccentText">{`${mediaBreakdown.length} jenis media`}</text>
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
              {`${milestone.completedCount} dari ${REFOLD_MILESTONES.length} selesai`}
            </text>
          </view>
          <view className="MilestoneList">
            {REFOLD_MILESTONES.map((item) => {
              const reached = totalMinutes >= item.hours * 60;
              return (
                <view key={item.hours} className="MilestoneRow">
                  <view className="MilestoneRow__left">
                    <text
                      className={
                        reached ? 'MilestoneTitle MilestoneTitle--done' : 'MilestoneTitle'
                      }
                    >
                      {`${item.hours} Jam — ${item.title}`}
                    </text>
                    <text className="MutedText">{item.stage}</text>
                  </view>
                  <text
                    className={
                      reached ? 'MilestoneStatus MilestoneStatus--done' : 'MilestoneStatus'
                    }
                  >
                    {reached ? 'Tercapai' : 'Belum'}
                  </text>
                </view>
              );
            })}
          </view>
        </view>
      </view>
      <RuleInfoDialog visible={showRuleInfo} onClose={() => setShowRuleInfo(false)} />
    </scroll-view>
  );
}
