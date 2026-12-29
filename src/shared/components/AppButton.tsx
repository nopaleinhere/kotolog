export type AppButtonVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'add';
export type AppButtonSize = 'sm' | 'md';

export interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  flex?: boolean;
  disabled?: boolean;
  prefix?: string;
  className?: string;
  textClassName?: string;
  testId?: string;
}

const VARIANT_WRAP: Record<AppButtonVariant, string> = {
  primary: 'PrimaryButton',
  secondary: 'SecondaryButton',
  danger: 'DangerButton',
  success: 'SuccessButton',
  add: 'CatalogAddBtn',
};

const VARIANT_TEXT: Record<AppButtonVariant, string> = {
  primary: 'PrimaryButton__text',
  secondary: 'SecondaryButton__text',
  danger: 'DangerButton__text',
  success: 'SuccessButton__text',
  add: 'CatalogAddBtn__text',
};

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  flex = false,
  disabled = false,
  prefix,
  className,
  textClassName,
  testId,
}: AppButtonProps) {
  const wrapClasses = [
    VARIANT_WRAP[variant],
    flex ? 'ButtonFlex' : '',
    size === 'sm' ? 'PhraseBatchBtn' : '',
    disabled ? 'ProtectionActionBtn--disabled' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const textClasses = [VARIANT_TEXT[variant], textClassName ?? ''].filter(Boolean).join(' ');

  return (
    <view
      data-testid={testId}
      className={wrapClasses}
      bindtap={() => {
        if (!disabled) onPress();
      }}
    >
      {prefix && (
        <text className={variant === 'add' ? 'CatalogAddBtn__plus' : textClasses}>
          {prefix}
        </text>
      )}
      <text className={textClasses}>{label}</text>
    </view>
  );
}
