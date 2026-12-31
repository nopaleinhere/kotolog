import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { EmptyStateCard } from '../../../shared/components/EmptyStateCard';
import { LANGUAGE_MAP } from '../../../shared/constants/immersion';
import { STRINGS } from '../../../shared/locales';
import type {
  CommunityPostKind,
  ShareableMilestoneCandidate,
} from '../logic/communityFeed';

interface ShareMilestoneSheetProps {
  visible: boolean;
  candidates: readonly ShareableMilestoneCandidate[];
  submitting: boolean;
  onShare: (candidate: ShareableMilestoneCandidate) => void;
  onClose: () => void;
}

function getKindLabel(kind: CommunityPostKind): string {
  if (kind === 'series_complete') return STRINGS.community.postKindSeries;
  if (kind === 'streak') return STRINGS.community.postKindStreak;
  if (kind === 'challenge') return STRINGS.community.postKindChallenge;
  return STRINGS.community.postKindMilestone;
}

export function ShareMilestoneSheet({
  visible,
  candidates,
  submitting,
  onShare,
  onClose,
}: ShareMilestoneSheetProps) {
  if (!visible) return null;

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={STRINGS.community.shareSheetTitle}
      subtitle={STRINGS.community.shareSheetSubtitle}
      hideCloseButton
      scrollable
      testId="community-share-sheet"
      footer={
        <AppButton
          variant="secondary"
          label={STRINGS.common.actions.close}
          onPress={onClose}
        />
      }
    >
      {candidates.length === 0 ? (
        <EmptyStateCard
          variant="dashed"
          title={STRINGS.community.shareSheetEmptyTitle}
          description={STRINGS.community.shareSheetEmptyDesc}
        />
      ) : (
        <view className="CommunityShareList">
          {candidates.map((item) => {
            const langMeta = LANGUAGE_MAP[item.language];
            return (
              <view key={item.id} className="CommunityShareItem">
                <view className="CommunityShareItem__meta">
                  <view className="CommunityShareItem__badges">
                    <view className={`CommunityKindPill CommunityKindPill--${item.kind}`}>
                      <text className="CommunityKindPill__text">
                        {getKindLabel(item.kind)}
                      </text>
                    </view>
                    {langMeta && (
                      <view className="CommunityRow__langMeta">
                        <image
                          src={langMeta.flag}
                          mode="aspectFit"
                          className="CommunityRow__langFlag"
                        />
                        <text className="MutedText">{langMeta.label}</text>
                      </view>
                    )}
                  </view>
                  <text className="CommunityShareItem__title">{item.title}</text>
                  <text className="MutedText">{item.subtitle}</text>
                </view>
                <AppButton
                  variant="primary"
                  size="sm"
                  disabled={submitting}
                  testId={`share-milestone-${item.id}`}
                  label={STRINGS.community.shareBtn}
                  onPress={() => onShare(item)}
                />
              </view>
            );
          })}
        </view>
      )}
    </BottomSheet>
  );
}
