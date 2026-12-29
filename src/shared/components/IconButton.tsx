import { Icon, type IconName } from './Icon';

export type IconButtonVariant = 'header' | 'catalog' | 'compact' | 'tts' | 'delete';

export interface IconButtonProps {
  icon?: IconName;
  iconSize?: number;
  iconColor?: string;
  label?: string;
  variant?: IconButtonVariant;
  active?: boolean;
  stopPropagation?: boolean;
  className?: string;
  testId?: string;
  onPress: () => void;
}

const VARIANT_CLASS: Record<IconButtonVariant, string> = {
  header: 'IconButton',
  catalog: 'CatalogIconBtn',
  compact: 'CatalogIconBtn ChallengeDeleteBtn',
  tts: 'CatalogIconBtn PhraseTtsBtn',
  delete: 'DeleteIconButton',
};

export function IconButton({
  icon,
  iconSize = 16,
  iconColor,
  label,
  variant = 'catalog',
  active = false,
  stopPropagation = false,
  className,
  testId,
  onPress,
}: IconButtonProps) {
  const classes = [
    VARIANT_CLASS[variant],
    active && variant === 'tts' ? 'TtsPlayBtn--playing' : '',
    active && variant === 'catalog' ? 'CatalogIconBtn--starred' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const tapProps = stopPropagation ? { catchtap: onPress } : { bindtap: onPress };

  return (
    <view data-testid={testId} className={classes} {...tapProps}>
      {icon ? (
        <Icon name={icon} size={iconSize} color={iconColor} />
      ) : label ? (
        <text className="CatalogIconBtn__text">{label}</text>
      ) : null}
    </view>
  );
}
