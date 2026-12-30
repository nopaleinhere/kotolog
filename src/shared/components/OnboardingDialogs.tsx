import { DAILY_GOAL_OPTIONS } from '../constants/immersion';
import { STRINGS } from '../locales';
import { formatDuration } from '../services/analytics';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from './overlayTouchGuard';

interface OnboardingDialogsProps {
  step: 'welcome' | 'goal';
  userName: string;
  dailyGoalMinutes: number;
  onChangeName: (name: string) => void;
  onSelectGoal: (minutes: number) => void;
  onNextToGoal: () => void;
  onFinish: () => void;
}

export function OnboardingDialogs({
  step,
  userName,
  dailyGoalMinutes,
  onChangeName,
  onSelectGoal,
  onNextToGoal,
  onFinish,
}: OnboardingDialogsProps) {
  const GOAL_LABELS = STRINGS.navigation.onboarding.goalLabels;
  return (
    <view className="ModalBackdrop ModalBackdrop--center" {...OVERLAY_TOUCH_GUARD}>
      {step === 'welcome' ? (
        <view className="OnboardingDialog" {...OVERLAY_SURFACE_GUARD}>
          <text className="SectionTitle">{STRINGS.navigation.onboarding.welcomeTitle}</text>
          <text className="MutedText">{STRINGS.navigation.onboarding.welcomeDesc}</text>
          <view className="OnboardingField">
            <text className="CardLabel">{STRINGS.navigation.onboarding.nameLabel}</text>
            <input
              className="TextInput"
              default-value={userName}
              placeholder={STRINGS.navigation.onboarding.namePlaceholder}
              maxlength={24}
              bindinput={(e) => onChangeName(e.detail.value)}
            />
          </view>
          <view className="PrimaryButton ProfileActionBtn" bindtap={onNextToGoal}>
            <text className="PrimaryButton__text">{STRINGS.navigation.onboarding.nextBtn}</text>
          </view>
        </view>
      ) : (
        <view className="OnboardingDialog" {...OVERLAY_SURFACE_GUARD}>
          <text className="SectionTitle">{STRINGS.navigation.onboarding.goalTitle}</text>
          <text className="MutedText">{STRINGS.navigation.onboarding.goalDesc}</text>
          <view className="SoftList">
            {DAILY_GOAL_OPTIONS.map((goal) => {
              const selected = dailyGoalMinutes === goal;
              return (
                <view
                  key={goal}
                  className={selected ? 'SoftList__item SoftList__item--active' : 'SoftList__item'}
                  bindtap={() => onSelectGoal(goal)}
                >
                  <text
                    className="SoftList__text"
                    style={selected ? { color: '#38bdf8' } : undefined}
                  >
                    {formatDuration(goal)}
                  </text>
                  <text className="MutedText">{GOAL_LABELS[goal] ?? ''}</text>
                </view>
              );
            })}
          </view>
          <view className="PrimaryButton ProfileActionBtn" bindtap={onFinish}>
            <text className="PrimaryButton__text">{STRINGS.navigation.onboarding.startBtn}</text>
          </view>
        </view>
      )}
    </view>
  );
}
