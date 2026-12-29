import { AppButton } from '../../../shared/components/AppButton';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from '../../../shared/components/overlayTouchGuard';
import { useEffect, useRef, useState } from '@lynx-js/react';

import { RARITY_META } from '../logic/achievements';
import type { AchievementProgress, AchievementRarity, AppTheme } from '../../../shared/types/immersion';
import { Icon } from '../../../shared/components/Icon';
import { STRINGS } from '../../../shared/locales';

const EXIT_MS = 220;

const RARITY_GLINT_COLOR: Record<AchievementRarity, { crest: string; banner: string }> = {
  common: { crest: '#f1f5f9', banner: '#e2e8f0' },
  rare: { crest: '#e0f2fe', banner: '#bae6fd' },
  epic: { crest: '#fae8ff', banner: '#f5d0fe' },
  legendary: { crest: '#fef9c3', banner: '#fef08a' },
};

interface TitleUnlockCelebrationProps {
  achievement: AchievementProgress | null;
  theme?: AppTheme;
  onEquip: (id: string) => void;
  onDismiss: () => void;
}

export function TitleUnlockCelebration({
  achievement,
  theme = 'dark',
  onEquip,
  onDismiss,
}: TitleUnlockCelebrationProps) {
  const [displayed, setDisplayed] = useState<AchievementProgress | null>(achievement);
  const [closing, setClosing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (achievement) {
      setClosing(false);
      setDisplayed(achievement);
    } else if (displayed) {
      setClosing(true);
      timerRef.current = setTimeout(() => {
        setDisplayed(null);
        setClosing(false);
        timerRef.current = null;
      }, EXIT_MS);
    }

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [achievement, displayed]);

  if (!displayed) {
    return null;
  }

  const rarity = displayed.rarity;
  const rarityMeta = RARITY_META[rarity];
  const glintColors = RARITY_GLINT_COLOR[rarity];
  const isLight = theme === 'light';
  const badgeColor = isLight ? rarityMeta.lightColor : rarityMeta.color;

  const handleDismiss = () => {
    if (!closing) {
      onDismiss();
    }
  };

  const handleEquip = () => {
    if (!closing) {
      onEquip(displayed.id);
    }
  };

  return (
    <view
      className={
        closing ? 'TitleUnlockBackdrop TitleUnlockBackdrop--exit' : 'TitleUnlockBackdrop TitleUnlockBackdrop--enter'
      }
      {...OVERLAY_TOUCH_GUARD}
    >
      <view
        key={displayed.id}
        className={closing ? 'TitleUnlockCard TitleUnlockCard--exit' : 'TitleUnlockCard TitleUnlockCard--enter'}
        style={{ borderColor: rarityMeta.border }}
        {...OVERLAY_SURFACE_GUARD}
      >
        <view className="TitleUnlockTopGlow" style={{ backgroundImage: rarityMeta.gradient }} />

        <view className="TitleUnlockParticles">
          <view className="TitleUnlockSpark TitleUnlockSpark--1" style={{ backgroundColor: rarityMeta.color }} />
          <view className="TitleUnlockSpark TitleUnlockSpark--2" style={{ backgroundColor: '#fde047' }} />
          <view className="TitleUnlockSpark TitleUnlockSpark--3" style={{ backgroundColor: rarityMeta.color }} />
          <view className="TitleUnlockSpark TitleUnlockSpark--4" style={{ backgroundColor: '#ffffff' }} />
          <view className="TitleUnlockSpark TitleUnlockSpark--5" style={{ backgroundColor: '#fde047' }} />
          <view className="TitleUnlockSpark TitleUnlockSpark--6" style={{ backgroundColor: rarityMeta.color }} />
          <view className="TitleUnlockSpark TitleUnlockSpark--7" style={{ backgroundColor: '#ffffff' }} />
          <view className="TitleUnlockSpark TitleUnlockSpark--8" style={{ backgroundColor: '#fde047' }} />
        </view>

        <view className="TitleUnlockHeader">
          <text className="TitleUnlockHeading">{STRINGS.profile.ui.gelarBaruTerbuka}</text>
          <text className="TitleUnlockCongrats">{STRINGS.profile.ui.selamatPencapaianBarumuBerhasil}</text>
        </view>

        <view className="TitleUnlockEmblemWrap">
          <view className="TitleUnlockCrest">
            <view className={`TitleUnlockCrest__body TitleUnlockCrest__body--${rarity}`}>
              <image
                src={rarityMeta.crestImage}
                mode="aspectFit"
                tint-color={rarityMeta.color}
                className={`TitleUnlockCrest__aura TitleUnlockCrest__aura--${rarity}`}
              />
              {(rarity === 'epic' || rarity === 'legendary') && (
                <image
                  src={rarityMeta.crestImage}
                  mode="aspectFit"
                  tint-color={glintColors.crest}
                  className={`TitleUnlockCrest__auraInner TitleUnlockCrest__auraInner--${rarity}`}
                />
              )}
              <image src={rarityMeta.crestImage} mode="aspectFit" className="TitleUnlockCrest__bg" />
              <image
                src={rarityMeta.crestImage}
                mode="aspectFit"
                tint-color={glintColors.crest}
                className={`TitleUnlockCrest__glint TitleUnlockCrest__glint--${rarity}`}
              />
              <view className="TitleUnlockCrest__icon">
                <Icon name={displayed.icon} size={26} color={rarityMeta.color} />
              </view>
            </view>
          </view>
        </view>

        <view className="EpicTitleBanner EpicTitleBanner--lg TitleUnlockBanner">
          <image
            src={rarityMeta.plateImage}
            mode="scaleToFill"
            tint-color={rarityMeta.color}
            className={`TitleUnlockBanner__aura TitleUnlockBanner__aura--${rarity}`}
          />
          <image src={rarityMeta.plateImage} mode="scaleToFill" className="EpicTitleBanner__bg" />
          <image
            src={rarityMeta.plateImage}
            mode="scaleToFill"
            tint-color={glintColors.banner}
            className={`TitleUnlockBanner__glint TitleUnlockBanner__glint--${rarity}`}
          />
          <view className="EpicTitleBanner__content">
            <Icon name={displayed.icon} size={14} color={rarityMeta.color} />
            <text
              className="TitleUnlockBanner__text"
              style={{ color: rarityMeta.color, textShadow: rarityMeta.textGlow }}
            >
              {displayed.title.toUpperCase()}
            </text>
          </view>
        </view>

        <view className="TitleUnlockRarityWrap">
          <view
            className="RarityBadge"
            style={{ backgroundColor: rarityMeta.softBg, borderColor: rarityMeta.border }}
          >
            <text className="RarityBadge__text" style={{ color: badgeColor }}>
              {rarityMeta.label}
            </text>
          </view>
        </view>

        <view className="TitleUnlockDivider" />

        <view className="TitleUnlockInfo">
          <text className="TitleUnlockName">{displayed.name}</text>
          <text className="TitleUnlockDesc">{displayed.description}</text>
        </view>

        <view className="ButtonRow TitleUnlockActions">
          <AppButton
            variant="secondary"
            flex
            label={STRINGS.profile.ui.nanti}
            onPress={handleDismiss}
          />
          <AppButton
            variant="primary"
            flex
            label={STRINGS.profile.ui.pakaiSekarang}
            onPress={handleEquip}
          />
        </view>
      </view>
    </view>
  );
}
