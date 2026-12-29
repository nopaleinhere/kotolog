export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  locked?: boolean;
  testId?: string;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  locked = false,
  testId,
}: ToggleSwitchProps) {
  const handleToggle = () => {
    if (!disabled) onChange(!checked);
  };

  const trackClass = [
    'SwitchTrack',
    checked ? 'SwitchTrack--on' : '',
    locked ? 'SwitchTrack--locked' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const control = (
    <view
      data-testid={testId}
      className={trackClass}
      style={disabled ? { opacity: 0.5 } : undefined}
      bindtap={handleToggle}
    >
      <view className={checked ? 'SwitchThumb SwitchThumb--on' : 'SwitchThumb'} />
    </view>
  );

  if (!label && !description) return control;

  return (
    <view className="RowBetween" bindtap={handleToggle}>
      <view className="SettingBlock__info">
        {label && <text className="SettingBlock__label">{label}</text>}
        {description && <text className="MutedText">{description}</text>}
      </view>
      {control}
    </view>
  );
}
