import { resolveCategoryMeta } from '../../features/catalogs/logic/catalogManager';
import type { ImmersionCategory, RefoldCategoryItem } from '../types/immersion';

interface CategoryBadgeProps {
  category: ImmersionCategory;
  categories?: readonly RefoldCategoryItem[];
  compact?: boolean;
}

export function CategoryBadge({ category, categories, compact = false }: CategoryBadgeProps) {
  const meta = resolveCategoryMeta(category, categories);
  return (
    <view className="Badge" style={{ backgroundColor: meta.softBg }}>
      <view className="Badge__dot" style={{ backgroundColor: meta.color }} />
      <text className="Badge__text" style={{ color: meta.color }}>
        {compact ? meta.shortLabel : meta.label}
      </text>
    </view>
  );
}
