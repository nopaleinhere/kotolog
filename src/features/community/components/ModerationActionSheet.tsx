import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { STRINGS } from '../../../shared/locales';
import type { ReportTargetType } from '../logic/communityFeed';

export interface ModerationTarget {
  targetType: ReportTargetType;
  targetId: string;
  userUid: string;
  displayName: string;
  isOwnPost?: boolean;
}

interface ModerationActionSheetProps {
  target: ModerationTarget | null;
  onBlockUser: (uid: string) => void;
  onOpenReport: (target: ModerationTarget) => void;
  onDeleteOwnPost: (postId: string) => void;
  onClose: () => void;
}

export function ModerationActionSheet({
  target,
  onBlockUser,
  onOpenReport,
  onDeleteOwnPost,
  onClose,
}: ModerationActionSheetProps) {
  if (!target) return null;

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={STRINGS.community.modSheetTitle}
      subtitle={`${target.displayName} • ${STRINGS.community.modSheetSubtitle}`}
      hideCloseButton
      testId="community-moderation-sheet"
      footer={
        <AppButton
          variant="secondary"
          label={STRINGS.common.actions.cancel}
          onPress={onClose}
        />
      }
    >
      <view className="CommunityModActions">
        {target.isOwnPost ? (
          <AppButton
            variant="danger"
            testId="community-mod-delete-post-btn"
            label={STRINGS.community.deletePostBtn}
            onPress={() => {
              const postId = target.targetId;
              onClose();
              onDeleteOwnPost(postId);
            }}
          />
        ) : (
          <>
            <view
              data-testid="community-mod-block-btn"
              className="CommunityModOption"
              bindtap={() => {
                const uid = target.userUid;
                onClose();
                onBlockUser(uid);
              }}
            >
              <text className="CommunityModOption__title">
                {STRINGS.community.modBlockUserBtn}
              </text>
              <text className="MutedText">{STRINGS.community.modBlockUserDesc}</text>
            </view>

            <view
              data-testid="community-mod-report-btn"
              className="CommunityModOption CommunityModOption--danger"
              bindtap={() => {
                const next = target;
                onClose();
                onOpenReport(next);
              }}
            >
              <text className="CommunityModOption__title CommunityModOption__title--danger">
                {STRINGS.community.modReportBtn}
              </text>
              <text className="MutedText">{STRINGS.community.modReportDesc}</text>
            </view>
          </>
        )}
      </view>
    </BottomSheet>
  );
}
