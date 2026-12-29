import { useMemo, useState } from '@lynx-js/react';

import { formatDuration } from '../../shared/services/analytics';
import type { KotoLogStore } from '../../state/useKotoLogStore';
import { computeSmartInsights } from './smartInsights';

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
            <text className="SectionTitle">Smart Insights</text>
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
              Bahasa Aktif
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
              Semua
            </text>
          </view>
        </view>
      </view>

      {/* 3 Compact Insight Tiles */}
      <view className="SmartInsightGrid">
        <view className="SmartInsightTile">
          <text className="SmartInsightTile__label">Jam Produktif</text>
          <text className="SmartInsightTile__value">
            {insights.peakHourBlock
              ? `${insights.peakHourBlock.label} (${insights.peakHourBlock.rangeLabel})`
              : 'Belum ada'}
          </text>
          <text className="SmartInsightTile__sub">
            {insights.peakHourBlock
              ? `${insights.peakHourBlock.sharePercent}% durasi • ${insights.peakHourBlock.sessions} sesi`
              : 'Catat sesi pertamamu'}
          </text>
        </view>

        <view className="SmartInsightTile">
          <text className="SmartInsightTile__label">Media Terbaik</text>
          <text className="SmartInsightTile__value">
            {insights.topComprehensionMedia ? insights.topComprehensionMedia.label : 'Belum dinilai'}
          </text>
          <text className="SmartInsightTile__sub">
            {insights.topComprehensionMedia
              ? `Pulse ${insights.topComprehensionMedia.avgPercent}% • ${insights.topComprehensionMedia.sessions} sesi`
              : 'Isi Comprehension Pulse'}
          </text>
        </view>
      </view>

      {/* Active vs Passive Split Bar */}
      <view className="SmartBalanceBox">
        <view className="RowBetween">
          <text className="SmartBalanceBox__label">Active vs Passive Immersion</text>
          <text className="SmartBalanceBox__meta">
            {`Target ${insights.refoldStage.targetActivePct}% / ${insights.refoldStage.targetPassivePct}%`}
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
            {`Active ${insights.activePassive.activePercent}% (${formatDuration(insights.activePassive.activeMinutes)})`}
          </text>
          <text className="SmartBalanceLegend__passive">
            {`Passive ${insights.activePassive.passivePercent}% (${formatDuration(insights.activePassive.passiveMinutes)})`}
          </text>
        </view>
      </view>

      {/* Recommendations */}
      <view className="SmartRecList">
        <text className="CardLabel">Rekomendasi Refold</text>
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
