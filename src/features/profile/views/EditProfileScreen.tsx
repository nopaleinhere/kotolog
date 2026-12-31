import { useState } from '@lynx-js/react';

import avatarDefault from '../../../assets/avatar-default.png';
import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Icon } from '../../../shared/components/Icon';
import { IconButton } from '../../../shared/components/IconButton';
import { RARITY_META } from '../logic/achievements';
import {
  pickSystemAvatar,
  useAvatarPickedListener,
} from '../../../shared/hooks/useAndroidBackHandler';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { AchievementProgress } from '../../../shared/types/immersion';
import { STRINGS } from '../../../shared/locales';

interface EditProfileScreenProps {
  store: KotoLogStore;
  achievements: readonly AchievementProgress[];
  activeTitle: AchievementProgress;
  onBack: () => void;
}

export function EditProfileScreen({
  store,
  achievements,
  activeTitle,
  onBack,
}: EditProfileScreenProps) {
  const [draftName, setDraftName] = useState(store.userName.slice(0, 10));
  const [draftAvatarUri, setDraftAvatarUri] = useState<string | null>(store.avatarUri);
  const [avatarSheetOpen, setAvatarSheetOpen] = useState(false);
  const [avatarNotice, setAvatarNotice] = useState<string | null>(null);
  const [draftTitleId, setDraftTitleId] = useState<string>(activeTitle.id);

  useAvatarPickedListener((ok, dataUriOrError) => {
    if (!ok) {
      setAvatarNotice(dataUriOrError || 'Gagal mengambil gambar.');
      return;
    }
    setDraftAvatarUri(dataUriOrError);
    setAvatarNotice(null);
  });

  const handlePickAvatar = (source: 'gallery' | 'camera') => {
    setAvatarSheetOpen(false);
    const launched = pickSystemAvatar(source);
    if (!launched) {
      setAvatarNotice(STRINGS.profile.extra.avatarAndroidOnly);
    }
  };

  const unlockedTitles = achievements.filter((a) => a.unlocked);
  const previewTitle =
    unlockedTitles.find((a) => a.id === draftTitleId) ?? activeTitle;
  const previewRarity = RARITY_META[previewTitle.rarity];
  const backIconColor = store.settings.theme === 'light' ? '#0f172a' : '#f8fafc';

  const handleSave = () => {
    const trimmed = draftName.trim().slice(0, 10);
    if (trimmed.length > 0) {
      store.setUserName(trimmed);
    }
    store.setAvatarUri(draftAvatarUri);
    store.setEquippedTitleId(previewTitle.id);
    onBack();
  };

  return (
    <view className="SubScreen">
      <view className="SubHeader">
        <IconButton
          variant="header"
          icon="back"
          iconSize={22}
          iconColor={backIconColor}
          testId="edit-profile-back-btn"
          onPress={onBack}
        />
        <text className="SubHeader__title">{STRINGS.profile.ui.editProfile}</text>
        <view className="SubHeader__spacer" />
      </view>

      <scroll-view scroll-orientation="vertical" className="ScreenScroll">
        <view className="ScreenContent">
          {/* Live Preview */}
          <view className="Card ProfileCard">
            <view className="ProfileAvatarFrame ProfileAvatarFrame--lg">
              <view
                className="ProfileAvatarWrap ProfileAvatarWrap--lg"
                style={{ borderColor: previewRarity.color }}
              >
                <image src={draftAvatarUri || avatarDefault} mode="aspectFill" className="ProfileAvatar" />
              </view>
              <view
                className="ProfileTierBadge ProfileTierBadge--lg"
                style={{ backgroundColor: previewRarity.color }}
              >
                <text className="ProfileTierBadge__text">{previewRarity.tierCode}</text>
              </view>
            </view>

            <view
              data-testid="avatar-change-btn"
              className="AvatarChangeLink"
              bindtap={() => setAvatarSheetOpen(true)}
            >
              <Icon
                name="camera"
                size={15}
                color={store.settings.theme === 'light' ? '#0284c7' : '#38bdf8'}
              />
              <text className="AvatarChangeLink__text">{STRINGS.profile.ui.gantiFoto}</text>
            </view>
            {avatarNotice && <text className="BackupNotice BackupNotice--error">{avatarNotice}</text>}

            <text className="ProfileCard__name">
              {draftName.trim().length > 0 ? draftName.trim() : store.userName}
            </text>

            <view className="EpicTitleBanner EpicTitleBanner--lg">
              <image
                src={previewRarity.plateImage}
                mode="scaleToFill"
                className="EpicTitleBanner__bg"
              />
              <view className="EpicTitleBanner__content">
                <Icon name={previewTitle.icon} size={13} color={previewRarity.color} />
                <text
                  className="EpicTitleBanner__text"
                  style={{ color: previewRarity.color, textShadow: previewRarity.textGlow }}
                >
                  {previewTitle.title.toUpperCase()}
                </text>
              </view>
            </view>
          </view>

          {/* Nama Profil */}
          <view className="Card">
            <view className="RowBetween">
              <text className="CardLabel">{STRINGS.profile.ui.namaProfil}</text>
              <text className="MutedText">{`${draftName.length}/10`}</text>
            </view>
            <input
              className="TextInput"
              default-value={draftName}
              placeholder={STRINGS.profile.ui.masukkanNamaKamu}
              maxlength={10}
              bindinput={(e) => setDraftName(e.detail.value.slice(0, 10))}
            />
          </view>

          {/* Pilih Gelar */}
          <view className="Card">
            <text className="CardLabel">{STRINGS.profile.ui.pilihGelarTerbuka}</text>
            <view className="SoftList">
              {unlockedTitles.map((item) => {
                const selected = previewTitle.id === item.id;
                const rMeta = RARITY_META[item.rarity];
                const isLight = store.settings.theme === 'light';
                const activeAccent =
                  item.rarity === 'common'
                    ? isLight
                      ? '#0284c7'
                      : '#38bdf8'
                    : isLight
                      ? rMeta.lightColor
                      : rMeta.color;
                const itemIconColor = isLight ? rMeta.lightColor : rMeta.color;
                return (
                  <view
                    key={item.id}
                    className={selected ? 'SoftList__item SoftList__item--active' : 'SoftList__item'}
                    style={
                      selected
                        ? { borderColor: activeAccent, borderLeftColor: activeAccent }
                        : undefined
                    }
                    bindtap={() => setDraftTitleId(item.id)}
                  >
                    <view className="SoftList__left">
                      <Icon
                        name={item.icon}
                        size={15}
                        color={selected ? activeAccent : itemIconColor}
                      />
                      <text
                        className="SoftList__text"
                        style={
                          selected ? { color: activeAccent, fontWeight: '700' } : undefined
                        }
                      >
                        {item.title}
                      </text>
                    </view>
                    <view className="SoftList__right">
                      <text className="MutedText" style={selected ? { color: activeAccent } : undefined}>
                        {rMeta.label}
                      </text>
                      {selected && (
                        <text className="SoftList__check" style={{ color: activeAccent }}>
                          ✓
                        </text>
                      )}
                    </view>
                  </view>
                );
              })}
            </view>
          </view>
        </view>
      </scroll-view>

      <view className="SubFooter">
        <AppButton
          variant="primary"
          className="SubFooter__btn"
          label={STRINGS.profile.ui.simpanPerubahan}
          onPress={handleSave}
        />
      </view>

      <BottomSheet
        visible={avatarSheetOpen}
        onClose={() => setAvatarSheetOpen(false)}
        title={STRINGS.profile.ui.gantiFotoProfil}
      >
            <view className="AvatarSheet__list">
              <view
                data-testid="avatar-gallery-btn"
                className="AvatarSheetOption"
                bindtap={() => handlePickAvatar('gallery')}
              >
                <view className="AvatarSheetOption__meta">
                  <text className="AvatarSheetOption__title">{STRINGS.profile.ui.pilihDariGaleri}</text>
                  <text className="MutedText">{STRINGS.profile.ui.ambilFotoDariPenyimpanan}</text>
                </view>
                <text className="AvatarSheetOption__arrow">›</text>
              </view>

              <view
                data-testid="avatar-camera-btn"
                className="AvatarSheetOption"
                bindtap={() => handlePickAvatar('camera')}
              >
                <view className="AvatarSheetOption__meta">
                  <text className="AvatarSheetOption__title">{STRINGS.profile.ui.ambilFotoLangsung}</text>
                  <text className="MutedText">{STRINGS.profile.ui.gunakanKameraPerangkatSekarang}</text>
                </view>
                <text className="AvatarSheetOption__arrow">›</text>
              </view>

              {draftAvatarUri && (
                <view
                  data-testid="avatar-reset-btn"
                  className="AvatarSheetOption AvatarSheetOption--danger"
                  bindtap={() => {
                    setDraftAvatarUri(null);
                    setAvatarSheetOpen(false);
                  }}
                >
                  <view className="AvatarSheetOption__meta">
                    <text className="AvatarSheetOption__title AvatarSheetOption__title--danger">{STRINGS.profile.ui.hapusFotoCustom}</text>
                    <text className="MutedText">{STRINGS.profile.ui.kembaliKeAvatarBawaan}</text>
                  </view>
                </view>
              )}
            </view>
      </BottomSheet>
    </view>
  );
}
