import { useMemo, useState } from '@lynx-js/react';

import { SegmentedControl } from '../../shared/components/SegmentedControl';
import { LANGUAGE_MAP } from '../../shared/constants/immersion';
import { formatDuration } from '../../shared/services/analytics';
import { buildMonthlyComparison } from './monthlyTrends';
import { formatString, STRINGS } from '../../shared/locales';
import type { KotoLogStore } from '../../state/useKotoLogStore';

interface MonthlyTrendsCardProps {
  store: KotoLogStore;
  todayKey: string;
}

export function MonthlyTrendsCard({ store, todayKey }: MonthlyTrendsCardProps) {
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [monthsWindow, setMonthsWindow] = useState<6 | 12>(6);

  const summary = useMemo(
    () =>
      buildMonthlyComparison(
        store.logs,
        todayKey,
        monthsWindow,
        scope === 'active' ? store.selectedLanguage : undefined,
      ),
    [store.logs, todayKey, monthsWindow, scope, store.selectedLanguage],
  );

  const deltaClass = (dir: 'up' | 'down' | 'flat') =>
    dir === 'up'
      ? 'TrendDelta TrendDelta--up'
      : dir === 'down'
        ? 'TrendDelta TrendDelta--down'
        : 'TrendDelta';

  return (
    <view className="Card TrendsCard" data-testid="monthly-trends-card">
      <view className="RowBetween">
        <view className="TrendsCard__headerText">
          <text className="SectionTitle">{STRINGS.stats.trends.title}</text>
          <text className="MutedText">
            {formatString(STRINGS.stats.trends.compareLabel, {
              current: summary.current.fullLabel,
              previous: summary.previous.fullLabel,
            })}
          </text>
        </view>
      </view>

      <SegmentedControl
        value={scope}
        onChange={setScope}
        variant="chip"
        options={[
          { id: 'active', label: LANGUAGE_MAP[store.selectedLanguage].label },
          { id: 'all', label: STRINGS.common.scope.allLanguages },
        ]}
      />

      {/* MoM KPI Grid */}
      <view className="TrendsKpiGrid">
        <view className="TrendsKpiBox">
          <view className="RowBetween">
            <text className="TrendsKpiBox__label">{STRINGS.stats.trends.kpiTotal}</text>
            <text className={deltaClass(summary.totalMinutesDelta.direction)}>
              {summary.totalMinutesDelta.label}
            </text>
          </view>
          <text className="TrendsKpiBox__value">{formatDuration(summary.current.totalMinutes)}</text>
          <text className="MutedText">
            {formatString(STRINGS.stats.trends.prevPrefix, {
              value: formatDuration(summary.previous.totalMinutes),
            })}
          </text>
        </view>

        <view className="TrendsKpiBox">
          <view className="RowBetween">
            <text className="TrendsKpiBox__label">{STRINGS.stats.trends.kpiAvgDaily}</text>
            <text className={deltaClass(summary.avgDailyDelta.direction)}>
              {summary.avgDailyDelta.label}
            </text>
          </view>
          <text className="TrendsKpiBox__value">{formatDuration(summary.current.avgDailyMinutes)}</text>
          <text className="MutedText">
            {formatString(STRINGS.stats.trends.prevPrefix, {
              value: formatDuration(summary.previous.avgDailyMinutes),
            })}
          </text>
        </view>

        <view className="TrendsKpiBox">
          <view className="RowBetween">
            <text className="TrendsKpiBox__label">{STRINGS.stats.trends.kpiSessions}</text>
            <text className={deltaClass(summary.sessionCountDelta.direction)}>
              {summary.sessionCountDelta.label}
            </text>
          </view>
          <text className="TrendsKpiBox__value">{`${summary.current.sessionCount}`}</text>
          <text className="MutedText">
            {formatString(STRINGS.stats.trends.prevPrefix, {
              value: summary.previous.sessionCount,
            })}
          </text>
        </view>

        <view className="TrendsKpiBox">
          <view className="RowBetween">
            <text className="TrendsKpiBox__label">{STRINGS.stats.trends.kpiPulse}</text>
            <text className={deltaClass(summary.comprehensionDelta.direction)}>
              {summary.comprehensionDelta.label}
            </text>
          </view>
          <text className="TrendsKpiBox__value">
            {summary.current.avgComprehension !== null
              ? `${summary.current.avgComprehension.toFixed(1)}/5`
              : '—'}
          </text>
          <text className="MutedText">
            {formatString(STRINGS.stats.trends.prevPrefix, {
              value:
                summary.previous.avgComprehension !== null
                  ? `${summary.previous.avgComprehension.toFixed(1)}/5`
                  : '—',
            })}
          </text>
        </view>
      </view>

      {/* 6 / 12-Month Bar Chart */}
      <view className="TrendsChartSection">
        <view className="RowBetween">
          <text className="CardLabel">
            {formatString(STRINGS.stats.trends.chartTitle, { months: monthsWindow })}
          </text>
          <SegmentedControl
            value={String(monthsWindow) as '6' | '12'}
            onChange={(val) => setMonthsWindow(val === '12' ? 12 : 6)}
            variant="window"
            options={[
              { id: '6', label: STRINGS.stats.trends.window6 },
              { id: '12', label: STRINGS.stats.trends.window12 },
            ]}
          />
        </view>
        <view className="TrendsChart">
        {summary.series.map((m, idx) => {
          const isCurrent = idx === summary.series.length - 1;
          const heightPct =
            m.totalMinutes <= 0
              ? 4
              : Math.max(8, Math.round((m.totalMinutes / summary.maxMinutes) * 100));
          const hoursLabel =
            m.totalMinutes >= 60
              ? `${Math.round((m.totalMinutes / 60) * 10) / 10}j`
              : m.totalMinutes > 0
                ? `${m.totalMinutes}m`
                : '';

          return (
            <view key={m.monthKey} className="TrendsBarCol">
              <text className="TrendsBarCol__val">{monthsWindow === 6 ? hoursLabel : ''}</text>
              <view className="TrendsBarTrack">
                <view
                  className={isCurrent ? 'TrendsBarFill TrendsBarFill--current' : 'TrendsBarFill'}
                  style={{ height: `${heightPct}%` }}
                />
              </view>
              <text
                className={
                  isCurrent
                    ? 'TrendsBarCol__label TrendsBarCol__label--current'
                    : 'TrendsBarCol__label'
                }
              >
                {m.label}
              </text>
            </view>
          );
        })}
        </view>
      </view>
    </view>
  );
}
