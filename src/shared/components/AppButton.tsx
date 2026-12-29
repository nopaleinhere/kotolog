export type AppButtonVariant = 'primary' | 'secondary' | 'danger' | 'add';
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
  testId?: string;
}

const VARIANT_WRAP: Record<AppButtonVariant, string> = {
  primary: 'PrimaryButton',
  secondary: 'SecondaryButton',
  danger: 'DangerButton',
  add: 'CatalogAddBtn',
};

const VARIANT_TEXT: Record<AppButtonVariant, string> = {
  primary: 'PrimaryButton__text',
  secondary: 'SecondaryButton__text',
  danger: 'DangerButton__text',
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

  return (
    <view
      data-testid={testId}
      className={wrapClasses}
      bindtap={() => {
        if (!disabled) onPress();
      }}
    >
      {prefix && (
        <text className={variant === 'add' ? 'CatalogAddBtn__plus' : VARIANT_TEXT[variant]}>
          {prefix}
        </text>
      )}
      <text className={VARIANT_TEXT[variant]}>{label}</text>
    </view>
  );
}
