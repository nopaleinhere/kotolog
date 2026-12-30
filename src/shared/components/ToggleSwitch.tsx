export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  locked?: boolean;
  size?: 'sm' | 'md';
  tone?: 'sky' | 'emerald';
  testId?: string;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  locked = false,
  size = 'md',
  tone = 'sky',
  testId,
}: ToggleSwitchProps) {
  const handleToggle = () => {
    if (!disabled) onChange(!checked);
  };

  const trackClass = [
    'SwitchTrack',
    size === 'sm' ? 'SwitchTrack--sm' : '',
    checked ? 'SwitchTrack--on' : '',
    checked && tone === 'emerald' ? 'SwitchTrack--emerald' : '',
    locked ? 'SwitchTrack--locked' : '',
    disabled ? 'SwitchTrack--disabled' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const thumbClass = [
    'SwitchThumb',
    size === 'sm' ? 'SwitchThumb--sm' : '',
    checked ? 'SwitchThumb--on' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const dotClass = [
    'SwitchThumb__dot',
    size === 'sm' ? 'SwitchThumb__dot--sm' : '',
    checked ? 'SwitchThumb__dot--on' : '',
    checked && tone === 'emerald' ? 'SwitchThumb__dot--emerald' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const control = (
    <view
      data-testid={testId}
      className={trackClass}
      bindtap={handleToggle}
    >
      <view className={thumbClass}>
        <view className={dotClass} />
      </view>
    </view>
  );

  if (!label && !description) return control;

  return (
    <view className="RowBetween SwitchRow" bindtap={handleToggle}>
      <view className="SettingBlock__info">
        {label && <text className="SettingBlock__label">{label}</text>}
        {description && <text className="MutedText">{description}</text>}
      </view>
      {control}
    </view>
  );
}
