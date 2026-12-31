import avatarDefault from '../../../assets/avatar-default.png';
import { AppButton } from '../../../shared/components/AppButton';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { OVERLAY_SURFACE_GUARD, OVERLAY_TOUCH_GUARD } from '../../../shared/components/overlayTouchGuard';
import { ToastBanner } from '../../../shared/components/ToastBanner';
import { ToggleSwitch } from '../../../shared/components/ToggleSwitch';
import { Icon } from '../../../shared/components/Icon';
import { IconButton } from '../../../shared/components/IconButton';
import { TitleCrestBadge } from '../../../shared/components/TitleCrestBadge';
import { OemGuideSheet } from '../components/OemGuideSheet';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { DAILY_GOAL_OPTIONS, LANGUAGES } from '../../../shared/constants/immersion';
import {
  communitySyncPublicProfile,
  sendTestDailyReminder,
} from '../../../shared/hooks/useAndroidBackHandler';
import {
  buildPublicProfilePayload,
  computeVerifiedCommunityStats,
} from '../../community/logic/communityStats';
import { getLocalDateKey } from '../../../shared/services/analytics';
import { RARITY_META } from '../logic/achievements';
import { formatDuration } from '../../../shared/services/analytics';
import { useState } from '@lynx-js/react';

import { CsvImportSheet } from '../components/CsvImportSheet';
import { SnapshotHistorySheet } from '../components/SnapshotHistorySheet';
import { YouTubeImportSheet } from '../components/YouTubeImportSheet';
import { formatSyncTimestamp } from '../logic/cloudSync';
import {
  APP_ICON_OPTIONS,
  useProfileController,
} from '../logic/useProfileController';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { AchievementProgress, AppTheme } from '../../../shared/types/immersion';
import { APP_LOCALES, formatString, STRINGS } from '../../../shared/locales';

interface ProfileScreenProps {
  store: KotoLogStore;
  activeTitle: AchievementProgress;
  unlockedCount: number;
  totalAchievements: number;
  onBack: () => void;
  onOpenEditProfile: () => void;
  onOpenAchievements: () => void;
  onOpenAuth: () => void;
  authOpen?: boolean;
  onLoggedOut?: () => void;
}

const NOTIFICATION_TIMES = ['19:00', '20:00', '21:00', '22:00'] as const;

const END_OF_DAY_OPTIONS = [
  { hour: 0, label: '00:00' },
  { hour: 2, label: '02:00' },
  { hour: 4, label: '04:00' },
  { hour: 6, label: '06:00' },
] as const;

export function ProfileScreen({
  store,
  activeTitle,
  unlockedCount,
  totalAchievements,
  onBack,
  onOpenEditProfile,
  onOpenAchievements,
  onOpenAuth,
  authOpen = false,
  onLoggedOut,
}: ProfileScreenProps) {
  const {
    showPermissionPrompt,
    setShowPermissionPrompt,
    permissionNotice,
    setPermissionNotice,
    overlayGranted,
    overlayNotice,
    batteryExempt,
    batteryNotice,
    dndGranted,
    dndNotice,
    activeAppIcon,
    appIconNotice,
    updateStatus,
    updateResult,
    apkDownload,
    backupNotice,
    pendingYouTube,
    setPendingYouTube,
    cloudEmail,
    cloudSignedIn,
    cloudDraftEmail,
    setCloudDraftEmail,
    cloudDraftPassword,
    setCloudDraftPassword,
    cloudBusy,
    cloudNotice,
    setCloudNotice,
    cloudToast,
    setCloudToast,
    showLogoutConfirm,
    setShowLogoutConfirm,
    pendingImport,
    setPendingImport,
    showOemGuide,
    setShowOemGuide,
    goalLanguage,
    setGoalLanguage,
    installedAppVersion,
    appEnv,
    activeGoalMinutes,
    settings,
    updateSettings,
    permissionGranted,
    handleCheckUpdate,
    handleCloudAuth,
    handleCloudSyncNow,
    handleCloudSignOut,
    handleConfirmCloudSignOut,
    handleExportJson,
    handleExportCsv,
    handleImportPick,
    handleYouTubeImportPick,
    handleConfirmYouTubeImport,
    handleConfirmImport,
    handleOpenDownload,
    handleNotificationSwitchTap,
    handleFocusDndSwitchTap,
    handleSelectAppIcon,
    handleOverlaySwitchTap,
    handleBatterySwitchTap,
    handleAllowPermission,
  } = useProfileController({ store, authOpen, onLoggedOut });

  const rarityMeta = RARITY_META[activeTitle.rarity];
  const isLight = settings.theme === 'light';
  const backIconColor = isLight ? '#0f172a' : '#f8fafc';
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [snapshotSheetOpen, setSnapshotSheetOpen] = useState(false);

  return (
    <view className="SubScreen">
      <view className="SubHeader">
        <IconButton
          variant="header"
          icon="back"
          iconSize={22}
          iconColor={backIconColor}
          testId="profile-back-btn"
          onPress={onBack}
        />
        <text className="SubHeader__title">{STRINGS.profile.ui.profil}</text>
        <view className="SubHeader__spacer" />
      </view>

      <scroll-view scroll-orientation="vertical" className="ScreenScroll">
        <view className="ScreenContent">
          {/* Kolom Profile: Avatar, Nama, Title Plate + Column Buttons */}
          <view className="Card ProfileCard">
            <view className="ProfileAvatarFrame ProfileAvatarFrame--lg">
              <view
                className="ProfileAvatarWrap ProfileAvatarWrap--lg"
                style={{ borderColor: rarityMeta.color }}
              >
                <image src={store.avatarUri || avatarDefault} mode="aspectFill" className="ProfileAvatar" />
              </view>
              <view
                className="ProfileTierBadge ProfileTierBadge--lg"
                style={{ backgroundColor: rarityMeta.color }}
              >
                <text className="ProfileTierBadge__text">{rarityMeta.tierCode}</text>
              </view>
            </view>

            <text className="ProfileCard__name">{store.userName}</text>

            <view className="EpicTitleBanner EpicTitleBanner--lg">
              <image
                src={rarityMeta.plateImage}
                mode="scaleToFill"
                className="EpicTitleBanner__bg"
              />
              <view className="EpicTitleBanner__content">
                <TitleCrestBadge
                  crestImage={rarityMeta.crestImage}
                  icon={activeTitle.icon}
                  color={rarityMeta.color}
                  size="sm"
                />
                <text
                  className="EpicTitleBanner__text"
                  style={{ color: rarityMeta.color, textShadow: rarityMeta.textGlow }}
                >
                  {activeTitle.title.toUpperCase()}
                </text>
              </view>
            </view>

            <view className="ProfileActionsCol">
              <AppButton
                variant="secondary"
                className="ProfileActionBtn"
                label={STRINGS.profile.ui.editProfile}
                onPress={onOpenEditProfile}
              />
              <AppButton
                variant="primary"
                className="ProfileActionBtn"
                label={`Achievement (${unlockedCount}/${totalAchievements})`}
                onPress={onOpenAchievements}
              />
            </view>
          </view>

          {/* Card Target Harian per Bahasa */}
          <view className="Card">
            <text className="SectionTitle">{STRINGS.profile.ui.targetHarianPerBahasa}</text>
            <text className="MutedText">{STRINGS.profile.ui.aturTargetDurasiImersi}</text>
            <view className="SpacerSm" />
            <view className="GoalLangGrid">
              {LANGUAGES.map((lang) => {
                const isSelectedLang = goalLanguage === lang.id;
                const langGoal = store.getDailyGoalForLanguage(lang.id);
                return (
                  <view
                    key={lang.id}
                    data-testid={`goal-lang-${lang.id}`}
                    className={
                      isSelectedLang ? 'GoalLangTile GoalLangTile--active' : 'GoalLangTile'
                    }
                    bindtap={() => setGoalLanguage(lang.id)}
                  >
                    <image src={lang.flag} mode="aspectFill" className="GoalLangTile__flag" />
                    <text
                      className={
                        isSelectedLang
                          ? 'GoalLangTile__name GoalLangTile__name--active'
                          : 'GoalLangTile__name'
                      }
                    >
                      {lang.label}
                    </text>
                    <text
                      className={
                        isSelectedLang
                          ? 'GoalLangTile__goal GoalLangTile__goal--active'
                          : 'GoalLangTile__goal'
                      }
                    >
                      {formatDuration(langGoal)}
                    </text>
                  </view>
                );
              })}
            </view>
            <view className="SpacerSm" />
            <view className="SoftSegment">
              {DAILY_GOAL_OPTIONS.map((goal) => {
                const selected = activeGoalMinutes === goal;
                return (
                  <view
                    key={goal}
                    data-testid={`goal-option-${goal}`}
                    className={
                      selected ? 'SoftSegment__item SoftSegment__item--active' : 'SoftSegment__item'
                    }
                    bindtap={() => store.setDailyGoalMinutes(goal, goalLanguage)}
                  >
                    <text
                      className={
                        selected ? 'SoftSegment__text SoftSegment__text--active' : 'SoftSegment__text'
                      }
                    >
                      {formatDuration(goal)}
                    </text>
                  </view>
                );
              })}
            </view>
          </view>

          {/* List App Settings (Simple & Minimalist) */}
          <view className="Card">
            <text className="SectionTitle">{STRINGS.profile.ui.pengaturanAplikasi}</text>

            {/* Notifikasi (Background Timer + Pengingat) */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">{STRINGS.profile.ui.notifikasi}</text>
                  <text className="MutedText">
                    {permissionGranted
                      ? STRINGS.profile.extra.notifActive
                      : STRINGS.profile.extra.notifInactive}
                  </text>
                </view>
                <ToggleSwitch
                  testId="notification-permission-switch"
                  checked={permissionGranted}
                  locked={permissionGranted}
                  onChange={handleNotificationSwitchTap}
                />
              </view>

              {permissionNotice && (
                <text className="PermissionNotice">{permissionNotice}</text>
              )}

              {permissionGranted && (
                <>
                  <view className="SettingSubRow">
                    <view className="SettingBlock__info">
                      <text className="SettingSubRow__label">{STRINGS.profile.ui.pengingatHarian}</text>
                      <text className="MutedText">{STRINGS.profile.ui.kirimPengingatJikaBelum}</text>
                    </view>
                    <ToggleSwitch
                      testId="daily-reminder-switch"
                      checked={settings.dailyReminderEnabled}
                      onChange={(next) => updateSettings({ dailyReminderEnabled: next })}
                    />
                  </view>

                  {settings.dailyReminderEnabled && (
                    <>
                      <view className="SoftSegment">
                        {NOTIFICATION_TIMES.map((time) => {
                          const selected = settings.notificationTime === time;
                          return (
                            <view
                              key={time}
                              className={
                                selected ? 'SoftSegment__item SoftSegment__item--active' : 'SoftSegment__item'
                              }
                              bindtap={() => updateSettings({ notificationTime: time })}
                            >
                              <text
                                className={
                                  selected
                                    ? 'SoftSegment__text SoftSegment__text--active'
                                    : 'SoftSegment__text'
                                }
                              >
                                {time}
                              </text>
                            </view>
                          );
                        })}
                      </view>
                      <view className="SpacerSm" />
                      <AppButton
                        variant="secondary"
                        testId="test-daily-reminder-btn"
                        label={STRINGS.profile.ui.kirimTesPengingat}
                        onPress={() => {
                          if (sendTestDailyReminder()) {
                            setPermissionNotice(STRINGS.profile.extra.testReminderSent);
                          } else {
                            setPermissionNotice(
                              STRINGS.profile.extra.testReminderAndroidOnly,
                            );
                          }
                        }}
                      />
                    </>
                  )}
                </>
              )}
            </view>

            {/* Kapsul Timer Mengambang */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">{STRINGS.profile.ui.kapsulTimerMengambang}</text>
                  <text className="MutedText">
                    {overlayGranted
                      ? STRINGS.profile.extra.overlayActive
                      : STRINGS.profile.extra.overlayInactive}
                  </text>
                </view>
                <ToggleSwitch
                  testId="overlay-permission-switch"
                  checked={overlayGranted}
                  locked={overlayGranted}
                  onChange={handleOverlaySwitchTap}
                />
              </view>

              {overlayNotice && <text className="PermissionNotice">{overlayNotice}</text>}
            </view>

            {/* Izin Latar Belakang / Bebas Pembatasan Baterai */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">{STRINGS.profile.ui.jalankanDiLatarBelakang}</text>
                  <text className="MutedText">
                    {batteryExempt
                      ? STRINGS.profile.extra.bgActive
                      : STRINGS.profile.extra.bgInactive}
                  </text>
                </view>
                <ToggleSwitch
                  testId="battery-exemption-switch"
                  checked={batteryExempt}
                  locked={batteryExempt}
                  onChange={handleBatterySwitchTap}
                />
              </view>

              {batteryNotice && <text className="PermissionNotice">{batteryNotice}</text>}

              <view
                data-testid="open-oem-guide-btn"
                className="OemTriggerRow"
                bindtap={() => setShowOemGuide(true)}
              >
                <view className="OemTriggerRow__info">
                  <text className="OemTriggerRow__title">{STRINGS.profile.ui.diagnostikPanduanRomFlyme}</text>
                  <text className="MutedText">{STRINGS.profile.ui.cegahNotifikasiTimerMati}</text>
                </view>
                <text className="OemTriggerRow__cta">{STRINGS.profile.ui.panduan}</text>
              </view>
            </view>

            {/* Mode Fokus: Jangan Ganggu (DND) */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">{STRINGS.profile.ui.senyapkanSaatModeFokus}</text>
                  <text className="MutedText">
                    {settings.focusDndEnabled
                      ? dndGranted
                        ? STRINGS.profile.extra.dndActiveGranted
                        : STRINGS.profile.extra.dndActiveDenied
                      : STRINGS.profile.extra.dndOff}
                  </text>
                </view>
                <ToggleSwitch
                  testId="focus-dnd-switch"
                  checked={settings.focusDndEnabled}
                  onChange={handleFocusDndSwitchTap}
                />
              </view>

              {dndNotice && <text className="PermissionNotice">{dndNotice}</text>}
            </view>

            {/* Bunyi Timer */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">{STRINGS.profile.ui.bunyiTimer}</text>
                  <text className="MutedText">{STRINGS.profile.ui.bunyiSingkatSaatHitung}</text>
                </view>
                <ToggleSwitch
                  testId="timer-sound-switch"
                  checked={settings.timerSoundEnabled}
                  onChange={(next) => updateSettings({ timerSoundEnabled: next })}
                />
              </view>
            </view>

            {/* Auto-Detect Media */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">
                    {STRINGS.profile.mediaAutoDetect.label}
                  </text>
                  <text className="MutedText">
                    {settings.mediaAutoDetectEnabled !== false
                      ? STRINGS.profile.mediaAutoDetect.descOn
                      : STRINGS.profile.mediaAutoDetect.descOff}
                  </text>
                </view>
                <ToggleSwitch
                  testId="media-auto-detect-switch"
                  checked={settings.mediaAutoDetectEnabled !== false}
                  onChange={(next) => updateSettings({ mediaAutoDetectEnabled: next })}
                />
              </view>
            </view>

            {/* Auto-Pause Pintar */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">
                    {STRINGS.profile.smartAutoPause.label}
                  </text>
                  <text className="MutedText">
                    {settings.smartAutoPauseEnabled === true
                      ? STRINGS.profile.smartAutoPause.descOn
                      : STRINGS.profile.smartAutoPause.descOff}
                  </text>
                </view>
                <ToggleSwitch
                  testId="smart-auto-pause-switch"
                  checked={settings.smartAutoPauseEnabled === true}
                  onChange={(next) => updateSettings({ smartAutoPauseEnabled: next })}
                />
              </view>
            </view>

            {/* Tema */}
            <view className="SettingBlock">
              <view className="SettingBlock__info">
                <text className="SettingBlock__label">{STRINGS.profile.ui.tema}</text>
                <text className="MutedText">{STRINGS.profile.ui.nuansaWarnaTampilanAplikasi}</text>
              </view>
              <view className="SoftSegment">
                {(
                  [
                    { id: 'dark', label: STRINGS.profile.themes.dark },
                    { id: 'midnight', label: STRINGS.profile.themes.midnight },
                    { id: 'light', label: STRINGS.profile.themes.light },
                  ] as const
                ).map((opt) => {
                  const selected = settings.theme === opt.id;
                  return (
                    <view
                      key={opt.id}
                      className={
                        selected ? 'SoftSegment__item SoftSegment__item--active' : 'SoftSegment__item'
                      }
                      bindtap={() => updateSettings({ theme: opt.id })}
                    >
                      <text
                        className={
                          selected
                            ? 'SoftSegment__text SoftSegment__text--active'
                            : 'SoftSegment__text'
                        }
                      >
                        {opt.label}
                      </text>
                    </view>
                  );
                })}
              </view>
            </view>

            <view className="SettingBlock">
              <view className="SettingBlock__text">
                <text className="SettingBlock__label">{STRINGS.profile.uiLanguage.label}</text>
                <text className="MutedText">{STRINGS.profile.uiLanguage.desc}</text>
              </view>
              <view className="SoftSegment">
                {APP_LOCALES.map((loc) => {
                  const selected = (settings.uiLocale ?? 'id') === loc.id;
                  return (
                    <view
                      key={loc.id}
                      data-testid={`ui-locale-${loc.id}`}
                      className={
                        selected ? 'SoftSegment__item SoftSegment__item--active' : 'SoftSegment__item'
                      }
                      bindtap={() => updateSettings({ uiLocale: loc.id })}
                    >
                      <text
                        className={
                          selected
                            ? 'SoftSegment__text SoftSegment__text--active'
                            : 'SoftSegment__text'
                        }
                      >
                        {loc.label}
                      </text>
                    </view>
                  );
                })}
              </view>
            </view>

            {/* Ikon Aplikasi (Alternative & Themed) */}
            <view className="SettingBlock">
              <view className="SettingBlock__info">
                <text className="SettingBlock__label">{STRINGS.profile.ui.ikonAplikasi}</text>
                <text className="MutedText">{STRINGS.profile.ui.pilihIkonLauncherAlternatif}</text>
              </view>
              <view className="AppIconGrid">
                {APP_ICON_OPTIONS.map((opt) => {
                  const selected = activeAppIcon === opt.id;
                  return (
                    <view
                      key={opt.id}
                      data-testid={`app-icon-${opt.id}`}
                      className={selected ? 'AppIconTile AppIconTile--active' : 'AppIconTile'}
                      bindtap={() => handleSelectAppIcon(opt.id)}
                    >
                      <view
                        className="AppIconSwatch"
                        style={{ backgroundColor: opt.bg, borderColor: opt.border }}
                      >
                        <text className="AppIconSwatch__k" style={{ color: opt.kColor }}>
                          K
                        </text>
                      </view>
                      <text
                        className={
                          selected
                            ? 'AppIconTile__label AppIconTile__label--active'
                            : 'AppIconTile__label'
                        }
                      >
                        {opt.label}
                      </text>
                    </view>
                  );
                })}
              </view>
              {appIconNotice && <text className="PermissionNotice">{appIconNotice}</text>}
            </view>

            {/* End of Day */}
            <view className="SettingBlock">
              <view className="SettingBlock__info">
                <text className="SettingBlock__label">{STRINGS.profile.ui.akhirHariEndOf}</text>
                <text className="MutedText">{STRINGS.profile.ui.batasPergantianHariUntuk}</text>
              </view>
              <view className="SoftSegment">
                {END_OF_DAY_OPTIONS.map((opt) => {
                  const selected = settings.endOfDayHour === opt.hour;
                  return (
                    <view
                      key={opt.hour}
                      className={
                        selected ? 'SoftSegment__item SoftSegment__item--active' : 'SoftSegment__item'
                      }
                      bindtap={() => updateSettings({ endOfDayHour: opt.hour })}
                    >
                      <text
                        className={
                          selected
                            ? 'SoftSegment__text SoftSegment__text--active'
                            : 'SoftSegment__text'
                        }
                      >
                        {opt.label}
                      </text>
                    </view>
                  );
                })}
              </view>
            </view>

            {/* Akun & Sinkronisasi Cloud */}
            <view className="SettingBlock" data-testid="cloud-sync-card">
              <view className="SettingBlock__info">
                <text className="SettingBlock__label">{STRINGS.profile.ui.akunSinkronisasiCloud}</text>
                <text className="MutedText">
                  {cloudSignedIn
                    ? STRINGS.profile.extra.cloudSubtitleOnline
                    : STRINGS.profile.extra.cloudSubtitleOffline}
                </text>
              </view>

              {!cloudSignedIn ? (
                <view className="OfflineWarningCard" data-testid="profile-offline-warning">
                  <text className="OfflineWarningCard__title">{STRINGS.profile.ui.modeOfflineAktif}</text>
                  <text className="OfflineWarningCard__desc">{STRINGS.profile.ui.dataImersiKamuSaat}</text>
                  <AppButton
                    variant="primary"
                    className="OfflineWarningCard__btn"
                    testId="profile-open-auth-btn"
                    label={STRINGS.profile.ui.masukDaftarAkun}
                    onPress={() => {
                      setCloudNotice(null);
                      onOpenAuth();
                    }}
                  />
                </view>
              ) : (
                <>
                  <view className="CloudConnectedInfo">
                    <view className="CloudConnectedDot" />
                    <text className="CloudConnectedInfo__text">
                      {formatString(STRINGS.profile.extra.cloudConnectedEmail, {
                        email: cloudEmail,
                        time: formatSyncTimestamp(settings.lastCloudSyncAt),
                      })}
                    </text>
                  </view>
                  <AppButton
                    variant="primary"
                    className="CloudSyncSingleBtn"
                    testId="cloud-sync-btn"
                    label={
                      cloudBusy
                        ? STRINGS.profile.extra.cloudSyncing
                        : STRINGS.profile.extra.cloudSyncNow
                    }
                    onPress={handleCloudSyncNow}
                  />
                </>
              )}

              {cloudNotice && (
                <text
                  data-testid="cloud-sync-notice"
                  className={
                    cloudNotice.tone === 'error'
                      ? 'BackupNotice BackupNotice--error'
                      : 'BackupNotice BackupNotice--success'
                  }
                >
                  {cloudNotice.text}
                </text>
              )}

              <view className="SettingSubRow">
                <ToggleSwitch
                  testId="community-public-profile-switch"
                  checked={settings.communityPublicProfile === true}
                  label={STRINGS.community.privacyToggleLabel}
                  description={
                    settings.communityPublicProfile === true
                      ? STRINGS.community.privacyToggleDescOn
                      : STRINGS.community.privacyToggleDescOff
                  }
                  onChange={(next) => {
                    updateSettings({ communityPublicProfile: next });
                    if (cloudSignedIn) {
                      const todayKey = getLocalDateKey(new Date(), settings.endOfDayHour);
                      const stats = computeVerifiedCommunityStats(store.logs, {
                        todayKey,
                        streakProtection: store.streakProtection,
                      });
                      const payload = buildPublicProfilePayload({
                        userName: store.userName,
                        avatarUri: store.avatarUri,
                        titleId: activeTitle.id,
                        titleName: activeTitle.title,
                        titleRarity: activeTitle.rarity,
                        primaryLanguage: store.selectedLanguage,
                        stats,
                        isPublic: next,
                      });
                      communitySyncPublicProfile(JSON.stringify(payload));
                    }
                  }}
                />
              </view>
            </view>

            {/* Backup & Restore Data (Lokal JSON / CSV) */}
            <view className="SettingBlock">
              <view className="SettingBlock__info">
                <text className="SettingBlock__label">{STRINGS.profile.ui.backupRestoreData}</text>
                <text className="MutedText">
                  {formatString(STRINGS.profile.extra.backupSummary, {
                    count: store.logs.length,
                  })}
                </text>
              </view>
              <view className="BackupActionRow">
                <AppButton
                  variant="secondary"
                  flex
                  testId="backup-export-json-btn"
                  label={STRINGS.profile.ui.exportJson}
                  onPress={handleExportJson}
                />
                <AppButton
                  variant="secondary"
                  flex
                  testId="backup-export-csv-btn"
                  label={STRINGS.profile.ui.exportCsv}
                  onPress={handleExportCsv}
                />
              </view>
              <AppButton
                variant="secondary"
                className="BackupImportBtn"
                testId="backup-import-btn"
                label={STRINGS.profile.ui.importBackupJson}
                onPress={handleImportPick}
              />
              <AppButton
                variant="secondary"
                className="BackupImportBtn"
                testId="profile-import-youtube-btn"
                label={STRINGS.profile.ui.imporYoutubeTakeoutJson}
                onPress={handleYouTubeImportPick}
              />
              <AppButton
                variant="secondary"
                className="BackupImportBtn"
                testId="profile-import-csv-btn"
                label={STRINGS.profile.csvImport.btnTitle}
                onPress={() => setCsvImportOpen(true)}
              />
              <AppButton
                variant="secondary"
                className="BackupImportBtn"
                testId="profile-snapshot-history-btn"
                label={STRINGS.profile.snapshots.openBtn}
                onPress={() => setSnapshotSheetOpen(true)}
              />
              <ToggleSwitch
                checked={settings.autoBackupEnabled !== false}
                testId="auto-backup-switch"
                label={STRINGS.profile.snapshots.autoToggleLabel}
                description={
                  settings.autoBackupEnabled !== false
                    ? STRINGS.profile.snapshots.autoToggleDescOn
                    : STRINGS.profile.snapshots.autoToggleDescOff
                }
                onChange={() =>
                  updateSettings({ autoBackupEnabled: settings.autoBackupEnabled === false })
                }
              />
              {backupNotice && (
                <text
                  data-testid="backup-status-notice"
                  className={
                    backupNotice.tone === 'error'
                      ? 'BackupNotice BackupNotice--error'
                      : 'BackupNotice BackupNotice--success'
                  }
                >
                  {backupNotice.text}
                </text>
              )}
            </view>

            {/* Pembaruan Aplikasi (Cek Update APK GitHub Releases) */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">{STRINGS.profile.ui.pembaruanAplikasi}</text>
                  <text className="MutedText">
                    {formatString(STRINGS.profile.extra.installedVersion, {
                      version: installedAppVersion,
                    })}
                  </text>
                </view>
                <AppButton
                  variant="secondary"
                  className="UpdateCheckBtn"
                  testId="check-update-btn"
                  label={
                    updateStatus === 'checking'
                      ? STRINGS.profile.extra.checkingUpdate
                      : STRINGS.profile.extra.checkUpdate
                  }
                  onPress={handleCheckUpdate}
                />
              </view>

              {updateResult && (
                <view
                  data-testid="update-status-banner"
                  className={
                    updateResult.status === 'update_available'
                      ? 'UpdateBanner UpdateBanner--available'
                      : updateResult.status === 'error'
                        ? 'UpdateBanner UpdateBanner--error'
                        : 'UpdateBanner'
                  }
                >
                  <text className="UpdateBanner__text">
                    {apkDownload?.status === 'downloading'
                      ? 'Mengunduh pembaruan...'
                      : apkDownload?.message || updateResult.message}
                  </text>
                  {apkDownload?.status === 'downloading' && (
                    <ProgressBar percentage={apkDownload.progress} color="#38BDF8" />
                  )}
                  {updateResult.status === 'update_available' && (
                    <AppButton
                      variant="primary"
                      className="UpdateDownloadBtn"
                      testId="download-update-btn"
                      label={
                        apkDownload?.status === 'downloading'
                          ? `Mengunduh... ${apkDownload.progress}%`
                          : 'Unduh & Pasang'
                      }
                      onPress={handleOpenDownload}
                    />
                  )}
                  {updateResult.status === 'error' && (
                    <AppButton
                      variant="secondary"
                      className="UpdateDownloadBtn"
                      testId="open-releases-fallback-btn"
                      label={STRINGS.profile.ui.bukaHalamanRilis}
                      onPress={handleOpenDownload}
                    />
                  )}
                </view>
              )}
            </view>
          </view>

          {cloudSignedIn && (
            <view className="ProfileLogoutWrap">
              <AppButton
                variant="danger"
                className="ProfileLogoutBtn"
                testId="cloud-signout-btn"
                label={STRINGS.profile.ui.logout}
                onPress={handleCloudSignOut}
              />
            </view>
          )}

          <view className="ProfileFooter">
            <text className="ProfileFooter__brand">{STRINGS.profile.ui.kotolog}</text>
            <text className="ProfileFooter__tagline">{STRINGS.profile.ui.languageImmersionTracker}</text>
            <text className="ProfileFooter__version">
              {appEnv === 'production'
                ? `Versi ${installedAppVersion}`
                : `Versi ${installedAppVersion} (${appEnv.toUpperCase()})`}
            </text>
          </view>
        </view>
      </scroll-view>

      {showPermissionPrompt && (
        <view className="ModalBackdrop" {...OVERLAY_TOUCH_GUARD}>
          <view className="PermissionDialog" {...OVERLAY_SURFACE_GUARD}>
            <text className="SectionTitle">{STRINGS.profile.ui.izinkanNotifikasiKotolog}</text>
            <text className="MutedText">{STRINGS.profile.ui.diperlukanUntukMenampilkanNotifikasi}</text>
            <view className="ButtonRow">
              <AppButton
                variant="secondary"
                flex
                label={STRINGS.profile.ui.tolak}
                onPress={() => setShowPermissionPrompt(false)}
              />
              <AppButton
                variant="primary"
                flex
                label={STRINGS.profile.ui.izinkan}
                onPress={handleAllowPermission}
              />
            </view>
          </view>
        </view>
      )}

      {pendingImport && (
        <view className="ModalBackdrop" {...OVERLAY_TOUCH_GUARD}>
          <view className="PermissionDialog" data-testid="backup-import-dialog" {...OVERLAY_SURFACE_GUARD}>
            <text className="SectionTitle">{STRINGS.profile.ui.pulihkanBackupData}</text>
            <text className="MutedText">
              {`File: ${pendingImport.fileName} • ${pendingImport.state.logs.length} sesi${
                pendingImport.exportedAt
                  ? ` • Diekspor ${pendingImport.exportedAt.slice(0, 10)}`
                  : ''
              }`}
            </text>
            <text className="MutedText">{STRINGS.profile.ui.pilihGabungkanUntukMenambah}</text>
            <view className="ButtonRow">
              <AppButton
                variant="primary"
                flex
                testId="backup-import-merge-btn"
                label={STRINGS.profile.ui.gabungkan}
                onPress={() => handleConfirmImport('merge')}
              />
              <AppButton
                variant="secondary"
                flex
                className="BackupReplaceBtn"
                textClassName="BackupReplaceBtn__text"
                testId="backup-import-replace-btn"
                label={STRINGS.profile.ui.gantiSemua}
                onPress={() => handleConfirmImport('replace')}
              />
            </view>
            <AppButton
              variant="secondary"
              className="BackupCancelBtn"
              testId="backup-import-cancel-btn"
              label={STRINGS.profile.ui.batal}
              onPress={() => setPendingImport(null)}
            />
          </view>
        </view>
      )}

      <ConfirmDialog
        visible={showLogoutConfirm}
        title={STRINGS.profile.ui.keluarDariAkun}
        description={STRINGS.profile.ui.dataLokalDiPerangkat}
        cancelLabel={STRINGS.profile.ui.batal}
        confirmLabel={STRINGS.profile.ui.logout}
        destructive
        testId="logout-confirm-dialog"
        cancelTestId="logout-cancel-btn"
        confirmTestId="logout-confirm-btn"
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={handleConfirmCloudSignOut}
      />

      <OemGuideSheet
        open={showOemGuide}
        notificationGranted={permissionGranted}
        batteryExempt={batteryExempt}
        overlayGranted={overlayGranted}
        onClose={() => setShowOemGuide(false)}
      />

      <YouTubeImportSheet
        visible={Boolean(pendingYouTube)}
        fileName={pendingYouTube?.fileName ?? 'watch-history.json'}
        entries={pendingYouTube?.entries ?? []}
        channels={pendingYouTube?.channels ?? []}
        defaultLanguage={store.selectedLanguage}
        endOfDayHour={store.settings.endOfDayHour}
        onClose={() => setPendingYouTube(null)}
        onConfirmImport={handleConfirmYouTubeImport}
      />

      <CsvImportSheet
        visible={csvImportOpen}
        store={store}
        onImported={(added, skipped) => {
          setCloudToast({
            tone: 'success',
            text: STRINGS.profile.csvImport.importedToast
              .replace('{added}', String(added))
              .replace('{skipped}', String(skipped)),
          });
        }}
        onClose={() => setCsvImportOpen(false)}
      />

      <SnapshotHistorySheet
        visible={snapshotSheetOpen}
        store={store}
        onNotice={(text) => setCloudToast({ tone: 'success', text })}
        onClose={() => setSnapshotSheetOpen(false)}
      />

      <ToastBanner toast={cloudToast} testId="cloud-sync-toast" />
    </view>
  );
}
