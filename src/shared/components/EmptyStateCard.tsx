export interface EmptyStateCardProps {
  title?: string;
  description: string;
  variant?: 'card' | 'dashed';
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyStateCard({
  title,
  description,
  variant = 'dashed',
  actionLabel,
  onAction,
}: EmptyStateCardProps) {
  return (
    <view className={variant === 'card' ? 'EmptyState EmptyState--card' : 'ChallengeEmpty'}>
      {title && <text className="EmptyTitle">{title}</text>}
      <text className={variant === 'card' ? 'EmptyState__desc' : 'MutedText'}>{description}</text>
      {actionLabel && onAction && (
        <view className="SecondaryButton" bindtap={onAction}>
          <text className="SecondaryButton__text">{actionLabel}</text>
        </view>
      )}
    </view>
  );
}
