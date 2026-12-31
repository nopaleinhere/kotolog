import avatarDefault from '../../../assets/avatar-default.png';
import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Icon, type IconName } from '../../../shared/components/Icon';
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
  userName?: string;
  avatarUri?: string | null;
  titleName?: string;
  titleColor?: string;
  onShare: (candidate: ShareableMilestoneCandidate) => void;
  onClose: () => void;
}

function getKindLabel(kind: CommunityPostKind): string {
  if (kind === 'series_complete') return STRINGS.community.postKindSeries;
  if (kind === 'streak') return STRINGS.community.postKindStreak;
  if (kind === 'challenge') return STRINGS.community.postKindChallenge;
  return STRINGS.community.postKindMilestone;
}

function getKindVisual(kind: CommunityPostKind): { icon: IconName; color: string } {
  if (kind === 'streak') return { icon: 'flame', color: '#f59e0b' };
  if (kind === 'series_complete') return { icon: 'spark', color: '#10b981' };
  if (kind === 'challenge') return { icon: 'swords', color: '#a855f7' };
  return { icon: 'crown', color: '#38bdf8' };
}

export function ShareMilestoneSheet({
  visible,
  candidates,
  submitting,
  userName,
  avatarUri,
  titleName,
  titleColor,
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
      {userName && (
        <view className="CommunityShareHero">
          <view
            className="CommunityShareHero__avatar"
            style={titleColor ? { borderColor: titleColor } : undefined}
          >
            <image
              src={avatarUri || avatarDefault}
              mode="aspectFill"
              className="CommunityAvatarPhoto"
            />
          </view>
          <view className="CommunityShareHero__meta">
            <text className="CommunityShareHero__name">{userName}</text>
            {titleName && (
              <text
                className="CommunityShareHero__title"
                style={titleColor ? { color: titleColor } : undefined}
              >
                {titleName}
              </text>
            )}
          </view>
        </view>
      )}

      {candidates.length === 0 ? (
        <view className="CommunityShareEmpty">
          <view className="CommunityGateIconWrap CommunityGateIconWrap--sm">
            <Icon name="crown" size={22} color="#38bdf8" />
          </view>
          <text className="CommunityEmptyTitle">
            {STRINGS.community.shareSheetEmptyTitle}
          </text>
          <text className="CommunityEmptyDesc">
            {STRINGS.community.shareSheetEmptyDesc}
          </text>
        </view>
      ) : (
        <view className="CommunityShareList">
          {candidates.map((item) => {
            const langMeta = LANGUAGE_MAP[item.language];
            const visual = getKindVisual(item.kind);
            return (
              <view
                key={item.id}
                className={`CommunityShareCard CommunityShareCard--${item.kind}`}
              >
                <view className="CommunityShareCard__top">
                  <view className="CommunityShareCard__identity">
                    <view
                      className={`CommunityShareMedallion CommunityShareMedallion--${item.kind}`}
                    >
                      <Icon name={visual.icon} size={22} color={visual.color} />
                    </view>
                    <view className={`CommunityKindPill CommunityKindPill--${item.kind}`}>
                      <text className="CommunityKindPill__text">
                        {getKindLabel(item.kind)}
                      </text>
                    </view>
                  </view>

                  {langMeta && (
                    <view className="CommunityRow__langPill">
                      <image
                        src={langMeta.flag}
                        mode="aspectFit"
                        className="CommunityRow__langFlag"
                      />
                      <text className="CommunityRow__langPillText">
                        {langMeta.label}
                      </text>
                    </view>
                  )}
                </view>

                <view className="CommunityShareCard__body">
                  <text className="CommunityShareCard__title">{item.title}</text>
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
