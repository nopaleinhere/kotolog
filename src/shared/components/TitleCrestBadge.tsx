import { Icon, type IconName } from './Icon';

export type TitleCrestBadgeSize = 'sm' | 'md' | 'lg';

export interface TitleCrestBadgeProps {
  crestImage: string;
  icon: IconName;
  color: string;
  size?: TitleCrestBadgeSize;
}

const CREST_DIMENSIONS: Record<
  TitleCrestBadgeSize,
  { box: number; iconSize: number; offsetBottom: number }
> = {
  sm: { box: 20, iconSize: 10, offsetBottom: 2 },
  md: { box: 24, iconSize: 12, offsetBottom: 3 },
  lg: { box: 28, iconSize: 14, offsetBottom: 3 },
};

/**
 * Precision shield crest badge with optical centering matched to the 1:1 PNG plates.
 */
export function TitleCrestBadge({
  crestImage,
  icon,
  color,
  size = 'md',
}: TitleCrestBadgeProps) {
  const { box, iconSize, offsetBottom } = CREST_DIMENSIONS[size];

  return (
    <view
      className="TitleCrestBadge"
      style={{ width: `${box}px`, height: `${box}px` }}
    >
      <image src={crestImage} mode="aspectFit" className="TitleCrestBadge__bg" />
      <view
        className="TitleCrestBadge__content"
        style={{ paddingBottom: `${offsetBottom}px` }}
      >
        <Icon name={icon} size={iconSize} color={color} />
      </view>
    </view>
  );
}
