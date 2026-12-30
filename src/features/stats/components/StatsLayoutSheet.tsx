import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { ExpandChevron } from '../../../shared/components/ExpandChevron';
import { ToggleSwitch } from '../../../shared/components/ToggleSwitch';
import { formatString, STRINGS } from '../../../shared/locales';
import type { AppTheme, StatsCardId, StatsLayoutConfig } from '../../../shared/types/settings';
import {
  createDefaultStatsLayout,
  moveStatsCard,
  sanitizeStatsLayout,
  toggleStatsCardVisibility,
} from '../logic/statsLayout';

interface StatsLayoutSheetProps {
  visible: boolean;
  layout: StatsLayoutConfig;
  theme: AppTheme;
  onChange: (next: StatsLayoutConfig) => void;
  onClose: () => void;
}

export function StatsLayoutSheet({
  visible,
  layout,
  theme,
  onChange,
  onClose,
}: StatsLayoutSheetProps) {
  const safeLayout = sanitizeStatsLayout(layout);
  const hiddenSet = new Set<StatsCardId>(safeLayout.hidden);
  const chevronColor = theme === 'light' ? '#334155' : '#e2e8f0';

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={STRINGS.stats.layout.sheetTitle}
      subtitle={STRINGS.stats.layout.sheetSubtitle}
      testId="stats-layout-sheet"
      hideCloseButton
      elevated
      scrollable
      footer={
        <>
          <AppButton
            variant="secondary"
            flex
            testId="stats-layout-reset-btn"
            label={STRINGS.stats.layout.resetDefault}
            onPress={() => onChange(createDefaultStatsLayout())}
          />
          <AppButton
            variant="primary"
            flex
            testId="stats-layout-done-btn"
            label={STRINGS.stats.layout.done}
            onPress={onClose}
          />
        </>
      }
    >
      <view className="StatsLayoutHint">
        <text className="MutedText">{STRINGS.stats.layout.pinnedHint}</text>
        {safeLayout.hidden.length > 0 && (
          <text className="CardInfoMeta">
            {formatString(STRINGS.stats.layout.hiddenCount, {
              count: safeLayout.hidden.length,
            })}
          </text>
        )}
      </view>

      <view className="StatsLayoutList">
        {safeLayout.order.map((cardId, idx) => {
          const isVisible = !hiddenSet.has(cardId);
          const isFirst = idx === 0;
          const isLast = idx === safeLayout.order.length - 1;
          const label = STRINGS.stats.layout.cards[cardId];

          return (
            <view
              key={cardId}
              className={
                isVisible ? 'StatsLayoutRow' : 'StatsLayoutRow StatsLayoutRow--hidden'
              }
            >
              <view className="StatsLayoutRow__move">
                <view
                  data-testid={`stats-card-up-${cardId}`}
                  className={
                    isFirst
                      ? 'StatsLayoutMoveBtn StatsLayoutMoveBtn--disabled'
                      : 'StatsLayoutMoveBtn'
                  }
                  bindtap={() => {
                    if (!isFirst) {
                      onChange(moveStatsCard(safeLayout, cardId, 'up'));
                    }
                  }}
                >
                  <ExpandChevron expanded size={12} color={chevronColor} />
                </view>
                <view
                  data-testid={`stats-card-down-${cardId}`}
                  className={
                    isLast
                      ? 'StatsLayoutMoveBtn StatsLayoutMoveBtn--disabled'
                      : 'StatsLayoutMoveBtn'
                  }
                  bindtap={() => {
                    if (!isLast) {
                      onChange(moveStatsCard(safeLayout, cardId, 'down'));
                    }
                  }}
                >
                  <ExpandChevron expanded={false} size={12} color={chevronColor} />
                </view>
              </view>

              <view className="StatsLayoutRow__meta">
                <text className="StatsLayoutRow__title">{label}</text>
              </view>

              <ToggleSwitch
                checked={isVisible}
                testId={`stats-card-toggle-${cardId}`}
                onChange={() => onChange(toggleStatsCardVisibility(safeLayout, cardId))}
              />
            </view>
          );
        })}
      </view>
    </BottomSheet>
  );
}
