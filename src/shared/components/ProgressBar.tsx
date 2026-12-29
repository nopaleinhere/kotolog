interface ProgressBarProps {
  percentage: number;
  color?: string;
}

export function ProgressBar({ percentage, color = '#38BDF8' }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  return (
    <view className="ProgressTrack">
      <view
        className="ProgressFill"
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </view>
  );
}
