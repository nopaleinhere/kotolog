export interface HorizontalSegment {
  percent: number;
  color: string;
  className?: string;
}

export interface HorizontalIndicatorProps {
  /** Single bar mode */
  percentage?: number;
  color?: string;
  /** Multi-segment split bar mode */
  segments?: readonly HorizontalSegment[];
  height?: number;
}

export function HorizontalIndicator({
  percentage = 0,
  color = '#38BDF8',
  segments,
  height,
}: HorizontalIndicatorProps) {
  const trackStyle = height ? { height: `${height}px` } : undefined;

  if (segments && segments.length > 0) {
    return (
      <view className="SmartBalanceTrack" style={trackStyle}>
        {segments.map((seg, idx) => {
          const clamped = Math.max(0, Math.min(100, seg.percent));
          return (
            <view
              key={idx}
              className={seg.className ?? 'SmartBalanceTrack__active'}
              style={{ width: `${clamped}%`, backgroundColor: seg.color }}
            />
          );
        })}
      </view>
    );
  }

  const clamped = Math.max(0, Math.min(100, percentage));
  return (
    <view className="ProgressTrack" style={trackStyle}>
      <view
        className="ProgressFill"
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </view>
  );
}
