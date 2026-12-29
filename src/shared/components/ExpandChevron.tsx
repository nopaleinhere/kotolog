import type { AppTheme } from '../types/immersion';
import { Icon } from './Icon';

export interface ExpandChevronProps {
  expanded?: boolean;
  size?: number;
  color?: string;
  theme?: AppTheme;
}

export function ExpandChevron({
  expanded = false,
  size = 14,
  color,
  theme = 'dark',
}: ExpandChevronProps) {
  const resolvedColor = color ?? (theme === 'light' ? '#64748b' : '#94a3b8');

  return (
    <view
      className={
        expanded
          ? 'ExpandChevron ExpandChevron--up'
          : 'ExpandChevron ExpandChevron--down'
      }
    >
      <Icon name="back" size={size} color={resolvedColor} />
    </view>
  );
}
