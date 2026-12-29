export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  testId?: string;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  testId,
}: ToggleSwitchProps) {
  const handleToggle = () => {
    if (!disabled) onChange(!checked);
  };

  const control = (
    <view
      data-testid={testId}
      className={checked ? 'Switch Switch--on' : 'Switch'}
      style={disabled ? { opacity: 0.5 } : undefined}
      bindtap={handleToggle}
    >
      <view className={checked ? 'Switch__thumb Switch__thumb--on' : 'Switch__thumb'} />
    </view>
  );

  if (!label && !description) return control;

  return (
    <view className="RowBetween" bindtap={handleToggle}>
      <view className="ChallengeCard__headerText">
        {label && <text className="SettingBlock__label">{label}</text>}
        {description && <text className="MutedText">{description}</text>}
      </view>
      {control}
    </view>
  );
}
