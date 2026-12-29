import type { ReactNode } from '@lynx-js/react';

export type AppCardVariant = 'card' | 'metric' | 'group' | 'subtle';

export interface AppCardProps {
  title?: string;
  subtitle?: string;
  headerRight?: ReactNode;
  variant?: AppCardVariant;
  accentColor?: string;
  className?: string;
  testId?: string;
  onPress?: () => void;
  children: ReactNode;
}

const VARIANT_CLASS: Record<AppCardVariant, string> = {
  card: 'Card',
  metric: 'Card MetricCard',
  group: 'FilterSection FilterGroupCard',
  subtle: 'PacePeriodBox',
};

export function AppCard({
  title,
  subtitle,
  headerRight,
  variant = 'card',
  accentColor,
  className,
  testId,
  onPress,
  children,
}: AppCardProps) {
  const classes = [VARIANT_CLASS[variant], className ?? ''].filter(Boolean).join(' ');
  const headerTitleClass = variant === 'group' ? 'FilterSection__title' : 'SectionTitle';
  const tapProps = onPress ? { bindtap: onPress } : {};

  return (
    <view
      data-testid={testId}
      className={classes}
      style={accentColor ? { borderLeftWidth: '3px', borderLeftColor: accentColor } : undefined}
      {...tapProps}
    >
      {(title || subtitle || headerRight) && (
        <view className="RowBetween">
          <view className="ChallengeCard__headerText">
            {title && <text className={headerTitleClass}>{title}</text>}
            {subtitle && <text className="MutedText">{subtitle}</text>}
          </view>
          {headerRight}
        </view>
      )}
      {children}
    </view>
  );
}
