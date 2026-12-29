import { AppButton } from '../../../shared/components/AppButton';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from '../../../shared/components/overlayTouchGuard';
import { useBackDismissable } from '../../../shared/hooks/useAndroidBackHandler';
import { STRINGS } from '../../../shared/locales';

interface RuleInfoButtonProps {
  testId?: string;
  onPress: () => void;
}

export function RuleInfoButton({ testId, onPress }: RuleInfoButtonProps) {
  return (
    <view
      data-testid={testId}
      className="RuleInfoBtn"
      bindtap={onPress}
    >
      <text className="RuleInfoBtn__text">i</text>
    </view>
  );
}

interface RuleInfoDialogProps {
  visible: boolean;
  onClose: () => void;
}

export function RuleInfoDialog({ visible, onClose }: RuleInfoDialogProps) {
  useBackDismissable(visible, onClose);

  if (!visible) return null;

  return (
    <view
      className="RuleInfoOverlay"
      data-testid="rule-info-dialog"
      {...OVERLAY_TOUCH_GUARD}
    >
      <view className="RuleInfoCard" {...OVERLAY_SURFACE_GUARD}>
        <text className="RuleInfoCard__title">{STRINGS.stats.ruleInfo.title}</text>
        <text className="RuleInfoCard__body">{STRINGS.stats.ruleInfo.body}</text>

        <view className="RuleInfoCard__list">
          <view className="RuleInfoCard__item">
            <view className="RuleInfoCard__dot RuleInfoCard__dot--live" />
            <text className="RuleInfoCard__itemText">{STRINGS.stats.ruleInfo.liveTimer}</text>
          </view>
          <view className="RuleInfoCard__item">
            <view className="RuleInfoCard__dot RuleInfoCard__dot--quick" />
            <text className="RuleInfoCard__itemText">{STRINGS.stats.ruleInfo.quickLog}</text>
          </view>
          <view className="RuleInfoCard__item">
            <view className="RuleInfoCard__dot RuleInfoCard__dot--edit" />
            <text className="RuleInfoCard__itemText">{STRINGS.stats.ruleInfo.editLog}</text>
          </view>
        </view>

        <AppButton
          variant="primary"
          className="RuleInfoCard__closeBtn"
          testId="rule-info-close-btn"
          label={STRINGS.stats.ruleInfo.confirmBtn}
          onPress={onClose}
        />
      </view>
    </view>
  );
}
