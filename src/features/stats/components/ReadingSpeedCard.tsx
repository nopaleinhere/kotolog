import { useMemo, useState } from '@lynx-js/react';

import { EmptyStateCard } from '../../../shared/components/EmptyStateCard';
import { OptionChips } from '../../../shared/components/OptionChips';
import { formatString, STRINGS } from '../../../shared/locales';
import type { ImmersionLog, LanguageCode, ReadingUnit } from '../../../shared/types/immersion';
import { computeReadingSpeedSummary } from '../logic/readingSpeed';

interface ReadingSpeedCardProps {
  logs: ImmersionLog[];
  language: LanguageCode;
}

export function ReadingSpeedCard({ logs, language }: ReadingSpeedCardProps) {
  const [unit, setUnit] = useState<ReadingUnit>('pages');

  const summary = useMemo(
    () => computeReadingSpeedSummary(logs, language, unit),
    [logs, language, unit],
  );

  const unitLabel =
    unit === 'chars'
      ? STRINGS.stats.readingSpeed.unitChars
      : unit === 'words'
        ? STRINGS.stats.readingSpeed.unitWords
        : STRINGS.stats.readingSpeed.unitPages;

  const maxSpeed = Math.max(
    1,
    ...summary.recentPoints.map((p) => p.speedPerHour),
  );

  return (
    <view className="Card" data-testid="reading-speed-card">
      <view className="RowBetween">
        <text className="SectionTitle">{STRINGS.stats.readingSpeed.title}</text>
        {summary.trendDeltaPercent !== null && (
          <text
            className={
              summary.trendDeltaPercent >= 0
                ? 'ReadingSpeed__delta ReadingSpeed__delta--up'
                : 'ReadingSpeed__delta ReadingSpeed__delta--down'
            }
          >
            {`${summary.trendDeltaPercent >= 0 ? '+' : ''}${summary.trendDeltaPercent}%`}
          </text>
        )}
      </view>

      <view className="SpacerSm" />
      <OptionChips
        value={unit}
        onChange={(next) => setUnit(next as ReadingUnit)}
        options={[
          { id: 'pages', label: STRINGS.stats.readingSpeed.unitPages },
          { id: 'chars', label: STRINGS.stats.readingSpeed.unitChars },
          { id: 'words', label: STRINGS.stats.readingSpeed.unitWords },
        ]}
      />

      <view className="SpacerMd" />

      {summary.sessionCount === 0 ? (
        <EmptyStateCard
          variant="dashed"
          title={STRINGS.stats.readingSpeed.emptyTitle}
          description={STRINGS.stats.readingSpeed.emptyDesc}
        />
      ) : (
        <>
          <view className="ReadingSpeed__metrics">
            <view className="ReadingSpeed__metric">
              <text className="CardLabel">{STRINGS.stats.readingSpeed.avgLabel}</text>
              <text className="ReadingSpeed__metricVal">
                {`${summary.averageSpeedPerHour.toLocaleString()}${STRINGS.stats.readingSpeed.perHour}`}
              </text>
            </view>
            <view className="ReadingSpeed__metric">
              <text className="CardLabel">{STRINGS.stats.readingSpeed.bestLabel}</text>
              <text className="ReadingSpeed__metricVal ReadingSpeed__metricVal--accent">
                {`${summary.bestSpeedPerHour.toLocaleString()}${STRINGS.stats.readingSpeed.perHour}`}
              </text>
            </view>
            <view className="ReadingSpeed__metric">
              <text className="CardLabel">{STRINGS.stats.readingSpeed.totalLabel}</text>
              <text className="ReadingSpeed__metricVal">
                {`${summary.totalAmount.toLocaleString()} ${unitLabel}`}
              </text>
            </view>
          </view>

          <view className="SpacerSm" />
          <text className="MutedText">
            {formatString(STRINGS.stats.readingSpeed.sessionsLabel, {
              count: summary.sessionCount,
            })}
          </text>

          <view className="SpacerMd" />
          <view className="ReadingSpeed__bars">
            {summary.recentPoints.map((pt) => {
              const heightPct = Math.max(12, Math.round((pt.speedPerHour / maxSpeed) * 100));
              return (
                <view key={pt.logId} className="ReadingSpeed__barCol">
                  <text className="ReadingSpeed__barVal">{`${pt.speedPerHour}`}</text>
                  <view className="ReadingSpeed__barTrack">
                    <view
                      className="ReadingSpeed__barFill"
                      style={{ height: `${heightPct}%` }}
                    />
                  </view>
                  <text className="ReadingSpeed__barDate">{pt.dateKey.slice(5)}</text>
                </view>
              );
            })}
          </view>
        </>
      )}
    </view>
  );
}
