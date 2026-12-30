import { useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { Icon } from '../../../shared/components/Icon';
import { getStreakFlameTier, StreakFlame } from '../../../shared/components/StreakFlame';
import { LanguageRoadmapCard } from '../components/LanguageRoadmapCard';
import { MonthlyTrendsCard } from '../components/MonthlyTrendsCard';
import { ReadingSpeedCard } from '../components/ReadingSpeedCard';
import { ReflectionTimelineCard } from '../components/ReflectionTimelineCard';
import { PaceGoalsCard } from '../components/PaceGoalsCard';
import { SmartInsightsCard } from '../components/SmartInsightsCard';
import { StatsLayoutSheet } from '../components/StatsLayoutSheet';
import { StreakProtectionSheet } from '../components/StreakProtectionSheet';
import {
  getVisibleStatsCardOrder,
  sanitizeStatsLayout,
} from '../logic/statsLayout';
import type { StatsCardId } from '../../../shared/types/settings';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { RuleInfoButton, RuleInfoDialog } from '../components/RuleInfoDialog';
import { WrappedModal } from '../components/WrappedModal';
import { REFOLD_MILESTONES } from '../../../shared/constants/immersion';
import { evaluateAchievements, getActiveTitle } from '../../profile/logic/achievements';
import {
  type AnnualHeatmapCell,
  formatDuration,
  getAnnualHeatmap,
  getAvailableWrappedRecaps,
  getCategoryBreakdown,
  getComprehensionPulse,
  getHabitStats,
  getLanguageBreakdown,
  getLast7DaysSummary,
  getLocalDateKey,
  getMediaBreakdown,
  getNextMilestone,
  getTotalMinutes,
  shiftDateKey,
  type WrappedPeriod,
} from '../../../shared/services/analytics';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import { formatString, STRINGS } from '../../../shared/locales';

interface StatsScreenProps {
  store: KotoLogStore;
}

const HEATMAP_LEVEL_BG: Record<0 | 1 | 2 | 3, string> = {
  0: 'rgba(148, 163, 184, 0.12)',
  1: 'rgba(56, 189, 248, 0.3)',
  2: '#38BDF8',
  3: '#34D399',
};

const ANNUAL_LEVEL_BG: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'rgba(148, 163, 184, 0.14)',
  1: 'rgba(56, 189, 248, 0.28)',
  2: 'rgba(56, 189, 248, 0.58)',
  3: '#38BDF8',
  4: '#34D399',
};

export function StatsScreen({ store }: StatsScreenProps) {
  const [showRuleInfo, setShowRuleInfo] = useState(false);
  const [showProtectionSheet, setShowProtectionSheet] = useState(false);
  const [showLayoutSheet, setShowLayoutSheet] = useState(false);
  const [pulseScope, setPulseScope] = useState<'active' | 'all'>('active');
  const [annualScope, setAnnualScope] = useState<'active' | 'all'>('all');
  const [selectedAnnualCell, setSelectedAnnualCell] = useState<AnnualHeatmapCell | null>(null);
  const [activeWrappedPeriod, setActiveWrappedPeriod] = useState<WrappedPeriod | null>(null);
  const statsLayout = sanitizeStatsLayout(store.settings.statsLayout);
  const visibleStatsOrder = getVisibleStatsCardOrder(statsLayout);
  const todayKey = getLocalDateKey(new Date(), store.settings.endOfDayHour);
  const availableWrappedRecaps = getAvailableWrappedRecaps(
    store.logs,
    todayKey,
    store.dailyGoalMinutes,
  );
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const totalMinutes = getTotalMinutes(store.logs);
  const achievements = evaluateAchievements(store.logs, todayKey, store.dailyGoalMinutes);
  const activeTitle = getActiveTitle(achievements, store.equippedTitleId);
  const languageBreakdown = getLanguageBreakdown(store.logs);
  const categoryBreakdown = getCategoryBreakdown(store.logs);
  const activeCategories = categoryBreakdown.filter((item) => item.minutes > 0);
  const mediaBreakdown = getMediaBreakdown(store.logs);
  const last7Days = getLast7DaysSummary(store.logs, todayKey);
  const habit = getHabitStats(store.logs, todayKey, store.dailyGoalMinutes, store.streakProtection);
  const loggedYesterday = habit.heatmap28d.some(
    (c) => c.dateKey === yesterdayKey && c.minutes > 0,
  );
  const annualGoal =
    annualScope === 'active'
      ? store.getDailyGoalForLanguage(store.selectedLanguage)
      : store.dailyGoalMinutes;
  const annualHeatmap = getAnnualHeatmap(
    store.logs,
    todayKey,
    annualGoal,
    annualScope === 'active' ? store.selectedLanguage : undefined,
    store.streakProtection,
  );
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

  const flameMeta = getStreakFlameTier(habit.currentStreak, store.settings.theme);
  const heroTierClass =
    flameMeta.tier === 'idle'
      ? 'Card StatsStreakHero'
      : `Card StatsStreakHero StatsStreakHero--${flameMeta.tier}`;
  const flameBoxTierClass =
    flameMeta.tier === 'idle'
      ? 'StatsStreakHero__flameBox'
      : `StatsStreakHero__flameBox StatsStreakHero__flameBox--${flameMeta.tier}`;

  const renderStatsCard = (cardId: StatsCardId) => {
    switch (cardId) {
      case 'pace_goals':
        return <PaceGoalsCard key={cardId} store={store} todayKey={todayKey} />;
      case 'language_roadmap':
        return (
          <LanguageRoadmapCard
            key={cardId}
            logs={store.logs}
            language={store.selectedLanguage}
            todayKey={todayKey}
          />
        );
      case 'reading_speed':
        return (
          <ReadingSpeedCard
            key={cardId}
            logs={store.logs}
            language={store.selectedLanguage}
          />
        );
      case 'smart_insights':
        return <SmartInsightsCard key={cardId} store={store} />;
      case 'monthly_trends':
        return <MonthlyTrendsCard key={cardId} store={store} todayKey={todayKey} />;
      case 'reflection_timeline':
        return (
          <ReflectionTimelineCard
            key={cardId}
            store={store}
            todayKey={todayKey}
            longestStreak={habit.longestStreak}
          />
        );
      case 'language_breakdown':
        return (
          <view key={cardId} className="Card">
            <view className="RowBetween">
              <text className="SectionTitle">{STRINGS.stats.ui.distribusiBahasa}</text>
              <text className="CardInfoMeta">
                {languageBreakdown.length > 0
                  ? formatString(STRINGS.stats.overview.languagesLearned, {
                      count: languageBreakdown.length,
                    })
                  : STRINGS.stats.overview.allLanguagesLabel}
              </text>
            </view>

            {languageBreakdown.length === 0 ? (
              <text className="MutedText StatsEmptyNote">{STRINGS.stats.ui.belumAdaDataSesi}</text>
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
                        {formatString(STRINGS.stats.overview.sessionsInline, {
                          duration: formatDuration(item.minutes),
                          sessions: item.sessions,
                          percent: item.percentage,
                        })}
                      </text>
                    </view>
                    <ProgressBar percentage={item.percentage} color={item.color} />
                  </view>
                ))}
              </view>
            )}
          </view>
        );
      case 'last_7_days':
        return (
          <view key={cardId} className="Card">
            <view className="RowBetween">
              <text className="SectionTitle">{STRINGS.stats.ui.grafik7HariTerakhir}</text>
              <text className="CardInfoMeta">
                {formatString(STRINGS.stats.overview.totalPrefix, {
                  duration: formatDuration(habit.totalMinutes7d),
                })}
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
        );
      case 'habit_calendar':
        return (
          <view key={cardId} className="Card">
            <view className="RowBetween">
              <text className="SectionTitle">{STRINGS.stats.ui.kalenderHabit28Hari}</text>
              <text className="CardInfoMeta">
                {formatString(STRINGS.stats.overview.goalHitDays, {
                  days: habit.goalHitDays30d,
                })}
              </text>
            </view>
            <view className="HeatmapGrid">
              {heatmapWeeks.map((week, wIdx) => (
                <view key={wIdx} className="HeatmapRow">
                  {week.map((cell) => {
                    const protBg =
                      cell.minutes === 0 && cell.protection === 'freeze'
                        ? '#22D3EE'
                        : cell.minutes === 0 && cell.protection === 'rest'
                          ? '#A78BFA'
                          : HEATMAP_LEVEL_BG[cell.level];
                    const isBright = cell.level >= 2 || (cell.minutes === 0 && Boolean(cell.protection));
                    return (
                      <view
                        key={cell.dateKey}
                        className={cell.isToday ? 'HeatmapCell HeatmapCell--today' : 'HeatmapCell'}
                        style={{ backgroundColor: protBg }}
                      >
                        <text
                          className={
                            isBright
                              ? 'HeatmapCell__text HeatmapCell__text--dark'
                              : 'HeatmapCell__text'
                          }
                        >
                          {String(cell.dayNumber)}
                        </text>
                      </view>
                    );
                  })}
                </view>
              ))}
            </view>
            <view className="HeatmapLegend">
              <text className="MutedText">{STRINGS.stats.ui.kosong}</text>
              <view className="HeatmapLegend__swatches">
                <view className="HeatmapLegend__dot" style={{ backgroundColor: HEATMAP_LEVEL_BG[0] }} />
                <view className="HeatmapLegend__dot" style={{ backgroundColor: HEATMAP_LEVEL_BG[1] }} />
                <view className="HeatmapLegend__dot" style={{ backgroundColor: HEATMAP_LEVEL_BG[2] }} />
                <view className="HeatmapLegend__dot" style={{ backgroundColor: HEATMAP_LEVEL_BG[3] }} />
              </view>
              <text className="MutedText">{STRINGS.stats.ui.targetTercapai}</text>
            </view>
          </view>
        );
      case 'annual_heatmap':
        return (
          <view key={cardId} className="Card" data-testid="annual-heatmap-card">
            <view className="StatsCardHeader">
              <view className="RowBetween">
                <text className="SectionTitle">{STRINGS.stats.ui.heatmapTahunan}</text>
                <text className="CardInfoMeta">{STRINGS.stats.ui.label365Hari}</text>
              </view>
              <view className="StatsSegmentBar">
                <view
                  data-testid="annual-scope-active"
                  className={
                    annualScope === 'active'
                      ? 'StatsSegmentBar__item StatsSegmentBar__item--active'
                      : 'StatsSegmentBar__item'
                  }
                  bindtap={() => {
                    setAnnualScope('active');
                    setSelectedAnnualCell(null);
                  }}
                >
                  <text
                    className={
                      annualScope === 'active'
                        ? 'StatsSegmentBar__text StatsSegmentBar__text--active'
                        : 'StatsSegmentBar__text'
                    }
                  >{STRINGS.stats.ui.bahasaAktif}</text>
                </view>
                <view
                  data-testid="annual-scope-all"
                  className={
                    annualScope === 'all'
                      ? 'StatsSegmentBar__item StatsSegmentBar__item--active'
                      : 'StatsSegmentBar__item'
                  }
                  bindtap={() => {
                    setAnnualScope('all');
                    setSelectedAnnualCell(null);
                  }}
                >
                  <text
                    className={
                      annualScope === 'all'
                        ? 'StatsSegmentBar__text StatsSegmentBar__text--active'
                        : 'StatsSegmentBar__text'
                    }
                  >{STRINGS.stats.ui.semua}</text>
                </view>
              </view>
            </view>

            <view className="AnnualMiniStats">
              <view className="StatsMiniStat">
                <text className="StatsMiniStat__label">{STRINGS.stats.ui.hariAktif}</text>
                <text className="StatsMiniStat__value">{`${annualHeatmap.activeDays}`}</text>
              </view>
              <view className="StatsMiniStat">
                <text className="StatsMiniStat__label">{STRINGS.stats.ui.capaiTarget}</text>
                <text className="StatsMiniStat__value">{`${annualHeatmap.goalHitDays}`}</text>
              </view>
              <view className="StatsMiniStat">
                <text className="StatsMiniStat__label">{STRINGS.stats.ui.total}</text>
                <text className="StatsMiniStat__value">{formatDuration(annualHeatmap.totalMinutes)}</text>
              </view>
            </view>

            <view className="AnnualHeatmapFrame">
              <scroll-view scroll-orientation="horizontal" className="AnnualHeatmapScroll">
                <view className="AnnualHeatmapGrid">
                  {annualHeatmap.weeks.map((week, wIdx) => (
                    <view key={wIdx} className="AnnualHeatmapCol">
                      {week.map((cell, dIdx) => {
                        if (!cell) {
                          return <view key={`pad-${wIdx}-${dIdx}`} className="AnnualCell AnnualCell--empty" />;
                        }
                        const isSelected = selectedAnnualCell?.dateKey === cell.dateKey;
                        const annualBg =
                          cell.minutes === 0 && cell.protection === 'freeze'
                            ? '#22D3EE'
                            : cell.minutes === 0 && cell.protection === 'rest'
                              ? '#A78BFA'
                              : ANNUAL_LEVEL_BG[cell.level];
                        return (
                          <view
                            key={cell.dateKey}
                            className={
                              isSelected
                                ? 'AnnualCell AnnualCell--selected'
                                : cell.isToday
                                  ? 'AnnualCell AnnualCell--today'
                                  : 'AnnualCell'
                            }
                            style={{ backgroundColor: annualBg }}
                            bindtap={() => setSelectedAnnualCell(cell)}
                          />
                        );
                      })}
                    </view>
                  ))}
                </view>
              </scroll-view>
            </view>

            {selectedAnnualCell && (
              <view className="AnnualCellDetail" data-testid="annual-cell-detail">
                <text className="AnnualCellDetail__date">{selectedAnnualCell.readableDate}</text>
                <text className="AnnualCellDetail__value">
                  {selectedAnnualCell.minutes > 0
                    ? `${formatDuration(selectedAnnualCell.minutes)} (${selectedAnnualCell.sessions})`
                    : selectedAnnualCell.protection === 'freeze'
                      ? STRINGS.stats.overview.annualFreezeLabel
                      : selectedAnnualCell.protection === 'rest'
                        ? STRINGS.stats.overview.annualRestLabel
                        : STRINGS.stats.overview.annualEmptyLabel}
                </text>
              </view>
            )}

            <view className="HeatmapLegend">
              <text className="MutedText">{STRINGS.stats.ui.kosong}</text>
              <view className="HeatmapLegend__swatches">
                <view className="HeatmapLegend__dot" style={{ backgroundColor: ANNUAL_LEVEL_BG[0] }} />
                <view className="HeatmapLegend__dot" style={{ backgroundColor: ANNUAL_LEVEL_BG[1] }} />
                <view className="HeatmapLegend__dot" style={{ backgroundColor: ANNUAL_LEVEL_BG[2] }} />
                <view className="HeatmapLegend__dot" style={{ backgroundColor: ANNUAL_LEVEL_BG[3] }} />
                <view className="HeatmapLegend__dot" style={{ backgroundColor: ANNUAL_LEVEL_BG[4] }} />
                <view className="HeatmapLegend__dot" style={{ backgroundColor: '#22D3EE' }} />
                <view className="HeatmapLegend__dot" style={{ backgroundColor: '#A78BFA' }} />
              </view>
              <text className="MutedText">{STRINGS.stats.ui.targetFreezeRest}</text>
            </view>
          </view>
        );
      case 'comprehension_pulse':
        return (
          <view key={cardId} className="Card" data-testid="comprehension-pulse-card">
            <view className="StatsCardHeader">
              <view className="RowBetween">
                <text className="SectionTitle">{STRINGS.stats.ui.comprehensionPulse}</text>
                <text className="CardInfoMeta">
                  {comprehensionPulse.ratedSessions > 0
                    ? `${comprehensionPulse.avgPercent}%`
                    : STRINGS.stats.overview.noneYet}
                </text>
              </view>
              <view className="StatsSegmentBar">
                <view
                  data-testid="pulse-scope-active"
                  className={
                    pulseScope === 'active'
                      ? 'StatsSegmentBar__item StatsSegmentBar__item--active'
                      : 'StatsSegmentBar__item'
                  }
                  bindtap={() => setPulseScope('active')}
                >
                  <text
                    className={
                      pulseScope === 'active'
                        ? 'StatsSegmentBar__text StatsSegmentBar__text--active'
                        : 'StatsSegmentBar__text'
                    }
                  >{STRINGS.stats.ui.bahasaAktif}</text>
                </view>
                <view
                  data-testid="pulse-scope-all"
                  className={
                    pulseScope === 'all'
                      ? 'StatsSegmentBar__item StatsSegmentBar__item--active'
                      : 'StatsSegmentBar__item'
                  }
                  bindtap={() => setPulseScope('all')}
                >
                  <text
                    className={
                      pulseScope === 'all'
                        ? 'StatsSegmentBar__text StatsSegmentBar__text--active'
                        : 'StatsSegmentBar__text'
                    }
                  >{STRINGS.stats.ui.semua}</text>
                </view>
              </view>
            </view>

            {comprehensionPulse.ratedSessions === 0 ? (
              <text className="MutedText StatsEmptyNote">{STRINGS.stats.ui.belumAdaRatingPemahaman}</text>
            ) : (
              <>
                <view className="PulseHeroBox">
                  <view className="PulseHeroBox__left">
                    <text className="CardLabel">{STRINGS.stats.ui.rataRataPemahaman}</text>
                    <text className="PulseHeroBox__value">{`${comprehensionPulse.avgPercent}%`}</text>
                    <text className="MutedText">
                      {formatString(STRINGS.stats.overview.ratedSessions, {
                        count: comprehensionPulse.ratedSessions,
                      })}
                    </text>
                  </view>
                  {comprehensionPulse.deltaPercent !== null && (() => {
                    const isLight = store.settings.theme === 'light';
                    const trendColor =
                      comprehensionPulse.deltaPercent > 0
                        ? isLight
                          ? '#059669'
                          : '#34d399'
                        : comprehensionPulse.deltaPercent < 0
                          ? isLight
                            ? '#dc2626'
                            : '#f87171'
                          : '#94a3b8';
                    const trendLabel =
                      comprehensionPulse.deltaPercent > 0
                        ? `+${comprehensionPulse.deltaPercent}%`
                        : comprehensionPulse.deltaPercent < 0
                          ? `${comprehensionPulse.deltaPercent}%`
                          : STRINGS.stats.overview.trendStable;
                    return (
                      <view className="PulseTrendIndicator">
                        {comprehensionPulse.deltaPercent > 0 && (
                          <Icon name="trend-up" size={24} color={trendColor} />
                        )}
                        {comprehensionPulse.deltaPercent < 0 && (
                          <Icon name="trend-down" size={24} color={trendColor} />
                        )}
                        <text className="PulseTrendIndicator__text" style={{ color: trendColor }}>
                          {trendLabel}
                        </text>
                      </view>
                    );
                  })()}
                </view>

                <view className="PulseTimelineBox">
                  <text className="PulseTimelineBox__title">{STRINGS.stats.ui.trenHarianTerbaru}</text>
                  {comprehensionPulse.recentTrend.map((point) => (
                    <view key={point.dateKey} className="PulseRow">
                      <text className="PulseRow__date">{point.shortLabel}</text>
                      <view className="PulseRow__track">
                        <view
                          className="PulseRow__fill"
                          style={{
                            width: `${Math.max(8, point.avgPercent)}%`,
                            backgroundColor: point.color,
                          }}
                        />
                      </view>
                      <view className="PulseRow__meta">
                        <text className="PulseRow__pct" style={{ color: point.color }}>
                          {`${point.avgPercent}%`}
                        </text>
                        <text className="PulseRow__count">{`${point.sessions}x`}</text>
                      </view>
                    </view>
                  ))}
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
        );
      case 'category_breakdown':
        return (
          <view key={cardId} className="Card">
            <view className="RowBetween">
              <text className="SectionTitle">{STRINGS.stats.ui.distribusiKategoriRefold}</text>
              <text className="CardInfoMeta">
                {activeCategories.length > 0
                  ? formatString(STRINGS.stats.overview.categoryCount, {
                      count: activeCategories.length,
                    })
                  : STRINGS.stats.overview.noneYet}
              </text>
            </view>
            {activeCategories.length === 0 ? (
              <text className="MutedText StatsEmptyNote">{STRINGS.stats.ui.rincianKategoriRefoldAkan}</text>
            ) : (
              <view className="BreakdownList">
                {activeCategories.map((item) => (
                  <view key={item.category} className="BreakdownItem">
                    <view className="RowBetween">
                      <text className="BreakdownItem__label">{item.label}</text>
                      <text className="MutedText">
                        {formatString(STRINGS.stats.overview.sessionsInline, {
                          duration: formatDuration(item.minutes),
                          sessions: item.sessions,
                          percent: item.percentage,
                        })}
                      </text>
                    </view>
                    <ProgressBar percentage={item.percentage} color={item.color} />
                  </view>
                ))}
              </view>
            )}
          </view>
        );
      case 'media_breakdown':
        if (mediaBreakdown.length === 0) return null;
        return (
          <view key={cardId} className="Card">
            <view className="RowBetween">
              <text className="SectionTitle">{STRINGS.stats.ui.distribusiJenisMedia}</text>
              <text className="CardInfoMeta">
                {formatString(STRINGS.stats.overview.mediaTypeCount, {
                  count: mediaBreakdown.length,
                })}
              </text>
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
        );
      case 'refold_milestones':
        return (
          <view key={cardId} className="Card">
            <view className="RowBetween">
              <text className="SectionTitle">{STRINGS.stats.ui.refoldMilestones}</text>
              <text
                className={
                  milestone.completedCount >= REFOLD_MILESTONES.length
                    ? 'CardInfoMeta CardInfoMeta--done'
                    : 'CardInfoMeta'
                }
              >
                {formatString(STRINGS.stats.overview.milestonesDone, {
                  done: milestone.completedCount,
                  total: REFOLD_MILESTONES.length,
                })}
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
                        {formatString(STRINGS.stats.overview.milestoneHourTitle, {
                          hours: item.hours,
                          title: item.title,
                        })}
                      </text>
                      <text className="MutedText">{item.stage}</text>
                    </view>
                    <text
                      className={
                        reached ? 'MilestoneStatus MilestoneStatus--done' : 'MilestoneStatus'
                      }
                    >
                      {reached
                        ? STRINGS.stats.overview.reached
                        : STRINGS.stats.overview.notReached}
                    </text>
                  </view>
                );
              })}
            </view>
          </view>
        );
    }
  };

  return (
    <scroll-view scroll-orientation="vertical" className="ScreenScroll">
      <view className="ScreenContent">
        {/* Streak Hero Card */}
        <view className={heroTierClass}>
          <view className="StatsStreakHero__top">
            <view className="StatsStreakHero__left">
              <view className={flameBoxTierClass}>
                <StreakFlame streak={habit.currentStreak} theme={store.settings.theme} />
              </view>
              <view className="StatsStreakHero__main">
                <view className="RuleLabelRow">
                  <text className="CardLabel">{STRINGS.stats.ui.streakImersi}</text>
                  <RuleInfoButton
                    testId="stats-rule-info-btn"
                    onPress={() => setShowRuleInfo(true)}
                  />
                </view>
                <text className="StatsStreakHero__value">
                  {formatString(STRINGS.stats.overview.daysValue, {
                    days: habit.currentStreak,
                  })}
                </text>
              </view>
            </view>

            <text
              className={
                habit.loggedToday
                  ? 'StatsStreakStatus__text StatsStreakStatus__text--done'
                  : 'StatsStreakStatus__text'
              }
            >
              {habit.loggedToday
                ? STRINGS.stats.overview.loggedToday
                : STRINGS.stats.overview.notLoggedToday}
            </text>
          </view>

          <view className="StatsStreakHero__pills">
            <view className="StatsMiniStat">
              <text className="StatsMiniStat__label">{STRINGS.stats.ui.rekorTerbaik}</text>
              <text className="StatsMiniStat__value">
                {formatString(STRINGS.stats.overview.daysValue, {
                  days: habit.longestStreak,
                })}
              </text>
            </view>
            <view className="StatsMiniStat">
              <text className="StatsMiniStat__label">{STRINGS.stats.ui.hariAktif}</text>
              <text className="StatsMiniStat__value">
                {formatString(STRINGS.stats.overview.daysValue, {
                  days: habit.totalActiveDays,
                })}
              </text>
            </view>
            <view className="StatsMiniStat">
              <text className="StatsMiniStat__label">{STRINGS.stats.ui.konsistensi}</text>
              <text className="StatsMiniStat__value">{`${habit.consistencyRate30d}%`}</text>
            </view>
          </view>

          <view className="StatsProtectionRow">
            <text className="StatsProtectionRow__meta">
              {habit.todayProtection === 'freeze'
                ? STRINGS.stats.overview.protectedFreezeToday
                : habit.todayProtection === 'rest'
                  ? STRINGS.stats.overview.protectedRestToday
                  : formatString(STRINGS.stats.overview.freezesRemaining, {
                      count: habit.freezesRemainingThisMonth,
                    })}
            </text>
            <view
              data-testid="open-streak-protection-btn"
              className="StatsProtectionBtn"
              bindtap={() => setShowProtectionSheet(true)}
            >
              <text className="StatsProtectionBtn__text">{STRINGS.stats.ui.proteksiStreak}</text>
            </view>
          </view>
        </view>

        {/* Contextual Weekly & Monthly Wrapped Showcase Cards (auto-hidden when not relevant) */}
        {availableWrappedRecaps.map((recap) => {
          const isMonthly = recap.period === 'monthly';
          return (
            <view
              key={recap.period}
              data-testid={isMonthly ? 'wrapped-card-monthly' : 'wrapped-card-weekly'}
              className={
                isMonthly
                  ? 'Card WrappedShowcaseCard WrappedShowcaseCard--monthly'
                  : 'Card WrappedShowcaseCard WrappedShowcaseCard--weekly'
              }
            >
              <view className="RowBetween">
                <view
                  className={
                    isMonthly
                      ? 'WrappedShowcaseCard__badge WrappedShowcaseCard__badge--monthly'
                      : 'WrappedShowcaseCard__badge WrappedShowcaseCard__badge--weekly'
                  }
                >
                  <text
                    className={
                      isMonthly
                        ? 'WrappedShowcaseCard__badgeText WrappedShowcaseCard__badgeText--monthly'
                        : 'WrappedShowcaseCard__badgeText WrappedShowcaseCard__badgeText--weekly'
                    }
                  >
                    {isMonthly
                      ? STRINGS.stats.wrapped.monthlyBadge
                      : STRINGS.stats.wrapped.weeklyBadge}
                  </text>
                </view>
                <text className="MutedText">{recap.summary.dateRangeLabel}</text>
              </view>

              <view className="WrappedShowcaseCard__body">
                <text className="SectionTitle">
                  {isMonthly
                    ? STRINGS.stats.wrapped.monthlyTitle
                    : STRINGS.stats.wrapped.weeklyTitle}
                </text>
                <text className="MutedText">
                  {isMonthly
                    ? STRINGS.stats.wrapped.monthlyDesc
                    : STRINGS.stats.wrapped.weeklyDesc}
                </text>
              </view>

              <view className="WrappedShowcaseCard__stats">
                <view className="StatsMiniStat">
                  <text className="StatsMiniStat__label">
                    {isMonthly
                      ? STRINGS.stats.wrapped.stat30Days
                      : STRINGS.stats.wrapped.stat7Days}
                  </text>
                  <text className="StatsMiniStat__value">
                    {formatDuration(recap.summary.totalMinutes)}
                  </text>
                </view>
                {isMonthly ? (
                  <>
                    <view className="StatsMiniStat">
                      <text className="StatsMiniStat__label">
                        {STRINGS.stats.wrapped.statAvgDaily}
                      </text>
                      <text className="StatsMiniStat__value">
                        {formatDuration(recap.summary.avgDailyMinutes)}
                      </text>
                    </view>
                    <view className="StatsMiniStat">
                      <text className="StatsMiniStat__label">{STRINGS.stats.ui.hariAktif}</text>
                      <text className="StatsMiniStat__value">
                        {formatString(STRINGS.stats.wrapped.statActiveDays, {
                          days: recap.summary.activeDays,
                        })}
                      </text>
                    </view>
                  </>
                ) : (
                  <>
                    <view className="StatsMiniStat">
                      <text className="StatsMiniStat__label">{STRINGS.stats.ui.hariAktif}</text>
                      <text className="StatsMiniStat__value">
                        {formatString(STRINGS.stats.wrapped.statActiveDaysRatio, {
                          days: recap.summary.activeDays,
                        })}
                      </text>
                    </view>
                    <view className="StatsMiniStat">
                      <text className="StatsMiniStat__label">
                        {STRINGS.stats.wrapped.statSessions}
                      </text>
                      <text className="StatsMiniStat__value">
                        {`${recap.summary.totalSessions}`}
                      </text>
                    </view>
                  </>
                )}
              </view>

              <AppButton
                variant="primary"
                className={isMonthly ? 'WrappedMonthlyBtn' : undefined}
                testId={isMonthly ? 'open-wrapped-monthly-btn' : 'open-wrapped-weekly-btn'}
                label={
                  isMonthly
                    ? STRINGS.stats.wrapped.monthlyCta
                    : STRINGS.stats.wrapped.weeklyCta
                }
                onPress={() => setActiveWrappedPeriod(recap.period)}
              />
            </view>
          );
        })}

        {/* Ringkasan Global Lintas Bahasa */}
        <view className="MetricGrid">
          <view className="Card MetricCard">
            <text className="CardLabel">{STRINGS.stats.ui.totalLintasBahasa}</text>
            <text className="MetricValue">{formatDuration(totalMinutes)}</text>
            <text className="MutedText">
              {formatString(STRINGS.stats.overview.totalSessionsValue, {
                count: store.logs.length,
              })}
            </text>
          </view>
          <view className="Card MetricCard">
            <text className="CardLabel">{STRINGS.stats.ui.rataRataHarian}</text>
            <text className="MetricValue">{formatDuration(habit.avgMinutes7d)}</text>
            <text className="MutedText">{STRINGS.stats.ui.dalam7HariTerakhir}</text>
          </view>
        </view>

        {/* Bar Kustomisasi Layout Card Statistik (KTL-045) */}
        <view className="StatsLayoutBar">
          <text className="StatsLayoutBar__meta">
            {statsLayout.hidden.length > 0
              ? formatString(STRINGS.stats.layout.hiddenCount, {
                  count: statsLayout.hidden.length,
                })
              : ''}
          </text>
          <AppButton
            variant="secondary"
            size="sm"
            testId="open-stats-layout-btn"
            label={STRINGS.stats.layout.manageBtn}
            onPress={() => setShowLayoutSheet(true)}
          />
        </view>

        {/* Customizable & Reorderable Stats Cards (KTL-045) */}
        {visibleStatsOrder.map((cardId) => renderStatsCard(cardId))}
      </view>
      <RuleInfoDialog visible={showRuleInfo} onClose={() => setShowRuleInfo(false)} />
      <StreakProtectionSheet
        visible={showProtectionSheet}
        store={store}
        todayKey={todayKey}
        loggedToday={habit.loggedToday}
        loggedYesterday={loggedYesterday}
        onClose={() => setShowProtectionSheet(false)}
      />
      <StatsLayoutSheet
        visible={showLayoutSheet}
        layout={statsLayout}
        theme={store.settings.theme}
        onChange={(next) => store.updateSettings({ statsLayout: next })}
        onClose={() => setShowLayoutSheet(false)}
      />
      <WrappedModal
        open={activeWrappedPeriod !== null}
        initialPeriod={activeWrappedPeriod ?? 'weekly'}
        store={store}
        todayKey={todayKey}
        activeTitle={activeTitle}
        onClose={() => setActiveWrappedPeriod(null)}
      />
    </scroll-view>
  );
}
