import { useEffect, useRef, useState } from '@lynx-js/react';

import { RARITY_META } from '../logic/achievements';
import type { AchievementProgress, AppTheme } from '../../../shared/types/immersion';
import { Icon } from '../../../shared/components/Icon';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from '../../../shared/components/overlayTouchGuard';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { RuleInfoButton, RuleInfoDialog } from '../../stats/components/RuleInfoDialog';
import { formatString, STRINGS } from '../../../shared/locales';

const EXIT_ANIMATION_MS = 220;

interface AchievementsModalProps {
  visible: boolean;
  achievements: readonly AchievementProgress[];
  activeTitle: AchievementProgress;
  userName: string;
  theme?: AppTheme;
  onSelectTitle: (id: string) => void;
  onClose: () => void;
}

export function AchievementsModal({
  visible,
  achievements,
  activeTitle,
  userName,
  theme = 'dark',
  onSelectTitle,
  onClose,
}: AchievementsModalProps) {
  const [mounted, setMounted] = useState(visible);
  const [closing, setClosing] = useState(false);
  const [showRuleInfo, setShowRuleInfo] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (visible) {
      setClosing(false);
      setMounted(true);
    } else if (mounted) {
      setClosing(true);
      closeTimerRef.current = setTimeout(() => {
        setMounted(false);
        setClosing(false);
        closeTimerRef.current = null;
      }, EXIT_ANIMATION_MS);
    }

    return () => {
      if (closeTimerRef.current !== null) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [visible, mounted]);

  const handleClose = () => {
    if (!closing) {
      onClose();
    }
  };

  if (!mounted) {
    return null;
  }

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const activeRarity = RARITY_META[activeTitle.rarity];
  const isLight = theme === 'light';

  return (
    <view
      className={closing ? 'ModalBackdrop ModalBackdrop--exit' : 'ModalBackdrop ModalBackdrop--enter'}
      {...OVERLAY_TOUCH_GUARD}
    >
      <view
        className={closing ? 'ModalSheet ModalSheet--exit' : 'ModalSheet ModalSheet--enter'}
        {...OVERLAY_SURFACE_GUARD}
      >
        <view className="ModalHeader">
          <view className="ModalHeader__titleWrap">
            <view className="RuleLabelRow">
              <text className="SectionTitle">{STRINGS.profile.ui.gelarAchievement}</text>
              <RuleInfoButton
                testId="achievements-rule-info-btn"
                onPress={() => setShowRuleInfo(true)}
              />
            </view>
            <text className="MutedText">
              {formatString(STRINGS.profile.extra.achievementsUnlockedMeta, {
                name: userName,
                unlocked: unlockedCount,
                total: achievements.length,
              })}
            </text>
          </view>
          <view className="ModalCloseBtn" bindtap={handleClose}>
            <text className="ModalCloseBtn__text">{STRINGS.profile.ui.tutup}</text>
          </view>
        </view>

        <view
          className={closing ? 'ModalShowcase' : 'ModalShowcase ModalShowcase--enter'}
          style={{
            backgroundImage: activeRarity.gradient,
            borderColor: activeRarity.border,
            borderLeftColor: activeRarity.color,
          }}
        >
          <view className="RowBetween">
            <view className="EpicTitleBanner EpicTitleBanner--lg">
              <image
                src={activeRarity.plateImage}
                mode="scaleToFill"
                className="EpicTitleBanner__bg"
              />
              <view className="EpicTitleBanner__content">
                <Icon name={activeTitle.icon} size={14} color={activeRarity.color} />
                <text
                  className="ModalShowcase__title"
                  style={{ color: activeRarity.color, textShadow: activeRarity.textGlow }}
                >
                  {activeTitle.title.toUpperCase()}
                </text>
              </view>
            </view>
            <view
              className="RarityBadge"
              style={{ backgroundColor: activeRarity.softBg, borderColor: activeRarity.border }}
            >
              <text className="RarityBadge__text" style={{ color: activeRarity.color }}>
                {activeRarity.label}
              </text>
            </view>
          </view>
          <text className="MutedText" style={{ color: '#cbd5e1' }}>
            {activeTitle.description}
          </text>
        </view>

        <scroll-view scroll-orientation="vertical" className="ModalScroll">
          <view className="AchievementList">
            {achievements.map((item) => {
              const rMeta = RARITY_META[item.rarity];
              const badgeColor = isLight ? rMeta.lightColor : rMeta.color;
              const isEquipped = activeTitle.id === item.id;
              return (
                <view key={item.id} className="AchievementRow">
                  <view className="AchievementRow__top">
                    <view className="AchievementRow__meta">
                      <view className="AchievementRow__badges">
                        <view
                          className="AchievementRow__iconBadge"
                          style={{
                            backgroundColor: item.unlocked ? rMeta.softBg : 'rgba(100, 116, 139, 0.12)',
                            borderColor: item.unlocked ? rMeta.border : 'rgba(100, 116, 139, 0.25)',
                          }}
                        >
                          <Icon
                            name={item.icon}
                            size={13}
                            color={item.unlocked ? badgeColor : '#64748b'}
                          />
                        </view>
                        <view
                          className="RarityBadge"
                          style={{
                            backgroundColor: rMeta.softBg,
                            borderColor: rMeta.border,
                          }}
                        >
                          <text className="RarityBadge__text" style={{ color: badgeColor }}>
                            {rMeta.label}
                          </text>
                        </view>
                        <text
                          className="AchievementTitle"
                          style={{ color: item.unlocked ? badgeColor : '#64748b' }}
                        >
                          {item.title.toUpperCase()}
                        </text>
                      </view>
                      <text className="InsightRow__label">{item.name}</text>
                      <text className="MutedText">{item.description}</text>
                    </view>

                    {isEquipped ? (
                      <view className="EquipPill EquipPill--active">
                        <text
                          className="EquipPill__text"
                          style={{ color: isLight ? '#0284c7' : '#38bdf8' }}
                        >{STRINGS.profile.ui.dipakai}</text>
                      </view>
                    ) : item.unlocked ? (
                      <view className="EquipPill" bindtap={() => onSelectTitle(item.id)}>
                        <text
                          className="EquipPill__text"
                          style={{ color: isLight ? '#0f172a' : '#f8fafc' }}
                        >{STRINGS.profile.ui.pakai}</text>
                      </view>
                    ) : (
                      <view className="EquipPill EquipPill--locked">
                        <text className="EquipPill__text" style={{ color: '#64748b' }}>{STRINGS.profile.ui.terkunci}</text>
                      </view>
                    )}
                  </view>

                  {!item.unlocked && (
                    <view className="AchievementRow__progress">
                      <ProgressBar percentage={item.percentage} color={badgeColor} />
                      <text className="MutedText">{`${item.current}/${item.target} ${item.unit}`}</text>
                    </view>
                  )}
                </view>
              );
            })}
          </view>
        </scroll-view>
      </view>
      <RuleInfoDialog visible={showRuleInfo} onClose={() => setShowRuleInfo(false)} />
    </view>
  );
}
