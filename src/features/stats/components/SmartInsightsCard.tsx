import { useMemo, useState } from '@lynx-js/react';

import { formatDuration } from '../../../shared/services/analytics';
import { formatString, STRINGS } from '../../../shared/locales';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import { computeSmartInsights } from '../logic/smartInsights';

interface SmartInsightsCardProps {
  store: KotoLogStore;
}

export function SmartInsightsCard({ store }: SmartInsightsCardProps) {
  const [scope, setScope] = useState<'active' | 'all'>('active');

  const insights = useMemo(
    () =>
      computeSmartInsights(
        store.logs,
        scope === 'active' ? store.selectedLanguage : undefined,
        store.refoldCategories,
      ),
    [store.logs, scope, store.selectedLanguage, store.refoldCategories],
  );

  return (
    <view className="Card SmartInsightsCard" data-testid="smart-insights-card">
      <view className="StatsCardHeader">
        <view className="RowBetween">
          <view className="SmartInsightsTitleRow">
            <text className="SectionTitle">{STRINGS.stats.smartInsights.title}</text>
            <view className="SmartStagePill">
              <text className="SmartStagePill__text">{insights.refoldStage.code}</text>
            </view>
          </view>
          <text className="CardInfoMeta">{insights.refoldStage.title}</text>
        </view>

        <view className="StatsSegmentBar">
          <view
            data-testid="insights-scope-active"
            className={
              scope === 'active'
                ? 'StatsSegmentBar__item StatsSegmentBar__item--active'
                : 'StatsSegmentBar__item'
            }
            bindtap={() => setScope('active')}
          >
            <text
              className={
                scope === 'active'
                  ? 'StatsSegmentBar__text StatsSegmentBar__text--active'
                  : 'StatsSegmentBar__text'
              }
            >
              {STRINGS.stats.smartInsights.scopeActive}
            </text>
          </view>
          <view
            data-testid="insights-scope-all"
            className={
              scope === 'all'
                ? 'StatsSegmentBar__item StatsSegmentBar__item--active'
                : 'StatsSegmentBar__item'
            }
            bindtap={() => setScope('all')}
          >
            <text
              className={
                scope === 'all'
                  ? 'StatsSegmentBar__text StatsSegmentBar__text--active'
                  : 'StatsSegmentBar__text'
              }
            >
              {STRINGS.stats.smartInsights.scopeAll}
            </text>
          </view>
        </view>
      </view>

      {/* 3 Compact Insight Tiles */}
      <view className="SmartInsightGrid">
        <view className="SmartInsightTile">
          <text className="SmartInsightTile__label">
            {STRINGS.stats.smartInsights.peakHourLabel}
          </text>
          <text className="SmartInsightTile__value">
            {insights.peakHourBlock
              ? `${insights.peakHourBlock.label} (${insights.peakHourBlock.rangeLabel})`
              : STRINGS.stats.smartInsights.peakHourEmpty}
          </text>
          <text className="SmartInsightTile__sub">
            {insights.peakHourBlock
              ? formatString(STRINGS.stats.smartInsights.peakHourSub, {
                  share: insights.peakHourBlock.sharePercent,
                  sessions: insights.peakHourBlock.sessions,
                })
              : STRINGS.stats.smartInsights.peakHourSubEmpty}
          </text>
        </view>

        <view className="SmartInsightTile">
          <text className="SmartInsightTile__label">
            {STRINGS.stats.smartInsights.bestMediaLabel}
          </text>
          <text className="SmartInsightTile__value">
            {insights.topComprehensionMedia
              ? insights.topComprehensionMedia.label
              : STRINGS.stats.smartInsights.bestMediaEmpty}
          </text>
          <text className="SmartInsightTile__sub">
            {insights.topComprehensionMedia
              ? formatString(STRINGS.stats.smartInsights.bestMediaSub, {
                  percent: insights.topComprehensionMedia.avgPercent,
                  sessions: insights.topComprehensionMedia.sessions,
                })
              : STRINGS.stats.smartInsights.bestMediaSubEmpty}
          </text>
        </view>
      </view>

      {/* Active vs Passive Split Bar */}
      <view className="SmartBalanceBox">
        <view className="RowBetween">
          <text className="SmartBalanceBox__label">
            {STRINGS.stats.smartInsights.balanceLabel}
          </text>
          <text className="SmartBalanceBox__meta">
            {formatString(STRINGS.stats.smartInsights.balanceTarget, {
              active: insights.refoldStage.targetActivePct,
              passive: insights.refoldStage.targetPassivePct,
            })}
          </text>
        </view>
        <view className="SmartBalanceTrack">
          <view
            className="SmartBalanceTrack__active"
            style={{ width: `${insights.activePassive.activePercent}%` }}
          />
          <view
            className="SmartBalanceTrack__passive"
            style={{ width: `${insights.activePassive.passivePercent}%` }}
          />
        </view>
        <view className="RowBetween">
          <text className="SmartBalanceLegend__active">
            {formatString(STRINGS.stats.smartInsights.activeLegend, {
              percent: insights.activePassive.activePercent,
              duration: formatDuration(insights.activePassive.activeMinutes),
            })}
          </text>
          <text className="SmartBalanceLegend__passive">
            {formatString(STRINGS.stats.smartInsights.passiveLegend, {
              percent: insights.activePassive.passivePercent,
              duration: formatDuration(insights.activePassive.passiveMinutes),
            })}
          </text>
        </view>
      </view>

      {/* Recommendations */}
      <view className="SmartRecList">
        <text className="CardLabel">{STRINGS.stats.smartInsights.recTitle}</text>
        {insights.recommendations.map((tip, idx) => (
          <view key={idx} className="SmartRecItem">
            <view className="SmartRecItem__dot" />
            <text className="SmartRecItem__text">{tip}</text>
          </view>
        ))}
      </view>
    </view>
  );
}
