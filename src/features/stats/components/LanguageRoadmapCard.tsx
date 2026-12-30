import { useMemo } from '@lynx-js/react';

import { ProgressBar } from '../../../shared/components/ProgressBar';
import { formatString, STRINGS } from '../../../shared/locales';
import { formatReadableDate } from '../../../shared/services/analytics';
import type { ImmersionLog, LanguageCode } from '../../../shared/types/immersion';
import { computeLanguageRoadmap } from '../logic/languageRoadmap';

interface LanguageRoadmapCardProps {
  logs: ImmersionLog[];
  language: LanguageCode;
  todayKey: string;
}

export function LanguageRoadmapCard({
  logs,
  language,
  todayKey,
}: LanguageRoadmapCardProps) {
  const roadmap = useMemo(
    () => computeLanguageRoadmap(logs, language, todayKey),
    [logs, language, todayKey],
  );

  return (
    <view className="Card" data-testid="language-roadmap-card">
      <view className="RowBetween">
        <text className="SectionTitle">{STRINGS.stats.languageRoadmap.title}</text>
        <text className="RoadmapCard__badge">{roadmap.framework}</text>
      </view>

      <view className="SpacerSm" />
      <view className="RowBetween">
        <view>
          <text className="CardLabel">{STRINGS.stats.languageRoadmap.currentLabel}</text>
          <text className="RoadmapCard__tier">
            {roadmap.currentTier
              ? `${roadmap.framework} ${roadmap.currentTier.code}`
              : STRINGS.stats.languageRoadmap.starterLabel}
          </text>
        </view>
        {roadmap.nextTier ? (
          <view className="RoadmapCard__nextCol">
            <text className="CardLabel">{STRINGS.stats.languageRoadmap.nextLabel}</text>
            <text className="RoadmapCard__tier RoadmapCard__tier--next">
              {`${roadmap.framework} ${roadmap.nextTier.code}`}
            </text>
          </view>
        ) : (
          <text className="RoadmapCard__maxText">{STRINGS.stats.languageRoadmap.maxReached}</text>
        )}
      </view>

      <view className="SpacerMd" />
      <view className="RoadmapRail">
        {roadmap.tiers.map((tier) => (
          <view
            key={tier.code}
            className={`RoadmapRail__step RoadmapRail__step--${tier.status}`}
          >
            <text className={`RoadmapRail__code RoadmapRail__code--${tier.status}`}>
              {tier.code}
            </text>
            <text className="RoadmapRail__hours">{`${tier.targetHours}h`}</text>
          </view>
        ))}
      </view>

      <view className="SpacerMd" />
      <ProgressBar
        percentage={roadmap.progressPercent}
        color={roadmap.progressPercent >= 100 ? '#34D399' : '#38BDF8'}
      />

      <view className="SpacerSm" />
      <view className="RowBetween">
        <text className="MutedText">
          {roadmap.nextTier
            ? formatString(STRINGS.stats.languageRoadmap.hoursProgress, {
                hours: roadmap.totalHours,
                target: roadmap.nextTier.targetHours,
              })
            : `${roadmap.totalHours}h`}
        </text>
        <text className="CardInfoMeta">{`${roadmap.progressPercent}%`}</text>
      </view>

      {roadmap.nextTier && (
        <text className="MutedText">
          {formatString(STRINGS.stats.languageRoadmap.remainingHours, {
            hours: roadmap.remainingHours,
            tier: `${roadmap.framework} ${roadmap.nextTier.code}`,
          })}
        </text>
      )}

      <view className="SpacerSm" />
      <view className="RoadmapCard__metaBox">
        <text className="MutedText">
          {roadmap.estimatedDateKey
            ? formatString(STRINGS.stats.languageRoadmap.estDate, {
                date: formatReadableDate(roadmap.estimatedDateKey),
                pace: roadmap.recent30dHoursPerDay,
              })
            : STRINGS.stats.languageRoadmap.noPaceHint}
        </text>
        <text className="MutedText">
          {roadmap.avgComprehensionPercent !== null && roadmap.nextTier
            ? formatString(STRINGS.stats.languageRoadmap.pulseNote, {
                percent: roadmap.avgComprehensionPercent,
                min: roadmap.nextTier.minComprehensionPercent,
              })
            : STRINGS.stats.languageRoadmap.pulseEmpty}
        </text>
      </view>
    </view>
  );
}
