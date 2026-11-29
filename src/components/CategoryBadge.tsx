import { CATEGORY_MAP } from '../constants/immersion';
import type { ImmersionCategory } from '../types/immersion';

interface CategoryBadgeProps {
  category: ImmersionCategory;
  compact?: boolean;
}

export function CategoryBadge({ category, compact = false }: CategoryBadgeProps) {
  const meta = CATEGORY_MAP[category];
  return (
    <view className="Badge" style={{ backgroundColor: meta.softBg }}>
      <view className="Badge__dot" style={{ backgroundColor: meta.color }} />
      <text className="Badge__text" style={{ color: meta.color }}>
        {compact ? meta.shortLabel : meta.label}
      </text>
    </view>
  );
}
