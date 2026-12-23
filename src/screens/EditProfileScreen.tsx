import { useState } from '@lynx-js/react';

import avatarDefault from '../assets/avatar-default.png';
import { Icon } from '../components/Icon';
import { RARITY_META } from '../services/achievements';
import {
  pickSystemAvatar,
  useAvatarPickedListener,
} from '../hooks/useAndroidBackHandler';
import type { KotoLogStore } from '../state/useKotoLogStore';
import type { AchievementProgress } from '../types/immersion';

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
  const [draftName, setDraftName] = useState(store.userName);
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
      setAvatarNotice('Fitur ganti foto hanya tersedia pada aplikasi Android.');
    }
  };

  const unlockedTitles = achievements.filter((a) => a.unlocked);
  const previewTitle =
    unlockedTitles.find((a) => a.id === draftTitleId) ?? activeTitle;
  const previewRarity = RARITY_META[previewTitle.rarity];
  const backIconColor = store.settings.theme === 'light' ? '#0f172a' : '#f8fafc';

  const handleSave = () => {
    const trimmed = draftName.trim();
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
        <view className="IconButton" data-testid="edit-profile-back-btn" bindtap={onBack}>
          <Icon name="back" size={22} color={backIconColor} />
        </view>
        <text className="SubHeader__title">Edit Profile</text>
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
              <text className="AvatarChangeLink__text">Ganti Foto</text>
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
            <text className="CardLabel">Nama Profil</text>
            <input
              className="TextInput"
              default-value={draftName}
              placeholder="Masukkan nama kamu"
              maxlength={24}
              bindinput={(e) => setDraftName(e.detail.value)}
            />
          </view>

          {/* Pilih Gelar */}
          <view className="Card">
            <text className="CardLabel">Pilih Gelar Terbuka</text>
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
        <view className="PrimaryButton SubFooter__btn" bindtap={handleSave}>
          <text className="PrimaryButton__text">Simpan Perubahan</text>
        </view>
      </view>

      {avatarSheetOpen && (
        <view
          className="ModalBackdrop ModalBackdrop--sheet"
          bindtap={() => setAvatarSheetOpen(false)}
        >
          <view className="AvatarSheet ModalSheet--enter" catchtap={() => {}}>
            <view className="BottomSheetHandle" />
            <view className="RowBetween AvatarSheet__header">
              <text className="SectionTitle">Ganti Foto Profil</text>
              <view className="FilterCloseIconBtn" bindtap={() => setAvatarSheetOpen(false)}>
                <text className="FilterCloseIconBtn__text">✕</text>
              </view>
            </view>

            <view className="AvatarSheet__list">
              <view
                data-testid="avatar-gallery-btn"
                className="AvatarSheetOption"
                bindtap={() => handlePickAvatar('gallery')}
              >
                <view className="AvatarSheetOption__meta">
                  <text className="AvatarSheetOption__title">Pilih dari Galeri</text>
                  <text className="MutedText">Ambil foto dari penyimpanan perangkat</text>
                </view>
                <text className="AvatarSheetOption__arrow">›</text>
              </view>

              <view
                data-testid="avatar-camera-btn"
                className="AvatarSheetOption"
                bindtap={() => handlePickAvatar('camera')}
              >
                <view className="AvatarSheetOption__meta">
                  <text className="AvatarSheetOption__title">Ambil Foto Langsung</text>
                  <text className="MutedText">Gunakan kamera perangkat sekarang</text>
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
                    <text className="AvatarSheetOption__title AvatarSheetOption__title--danger">
                      Hapus Foto Custom
                    </text>
                    <text className="MutedText">Kembali ke avatar bawaan KotoLog</text>
                  </view>
                </view>
              )}
            </view>
          </view>
        </view>
      )}
    </view>
  );
}
