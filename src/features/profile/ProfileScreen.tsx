import { useEffect, useRef, useState } from '@lynx-js/react';

import avatarDefault from '../../assets/avatar-default.png';
import { Icon } from '../../shared/components/Icon';
import { OemGuideSheet } from './OemGuideSheet';
import { ProgressBar } from '../../shared/components/ProgressBar';
import { DAILY_GOAL_OPTIONS, LANGUAGES } from '../../shared/constants/immersion';
import { getAppEnvironment } from '../../config/firebase';
import {
  type ApkDownloadProgress,
  type AppIconKey,
  cloudAuthGetUser,
  cloudAuthSignIn,
  cloudAuthSignOut,
  cloudAuthSignUp,
  cloudSyncPull,
  cloudSyncPush,
  downloadAndInstallSystemApk,
  exportSystemBackupFile,
  getInitialAppIcon,
  getInitialBatteryOptimizationIgnored,
  getInitialDndPermission,
  getInitialOverlayPermission,
  openExternalUrl,
  pickSystemBackupFile,
  requestSystemBatteryOptimizationExemption,
  requestSystemDndPermission,
  requestSystemNotificationPermission,
  requestSystemOverlayPermission,
  sendTestDailyReminder,
  setSystemAppIcon,
  useApkDownloadProgressListener,
  useBackupEventsListener,
  useBatteryOptimizationListener,
  useCloudSyncListeners,
  useDndPermissionListener,
  useNotificationPermissionListener,
  useOverlayPermissionListener,
} from '../../shared/hooks/useAndroidBackHandler';
import { RARITY_META } from './achievements';
import { formatDuration } from '../../shared/services/analytics';
import {
  buildBackupFilename,
  buildCsvExport,
  buildJsonBackup,
  parseBackupJson,
} from './backup';
import {
  parseYouTubeTakeoutJson,
  type YouTubeChannelSummary,
  type YouTubeWatchEntry,
} from './youtubeTakeout';
import { YouTubeImportSheet } from './YouTubeImportSheet';
import {
  formatSyncTimestamp,
  resolveCloudSyncMerge,
  validateCloudAuthInput,
} from './cloudSync';
import { CURRENT_STORAGE_SCHEMA_VERSION } from '../../shared/services/storageMigration';
import {
  checkForAppUpdate,
  getInstalledAppVersion,
  GITHUB_RELEASES_PAGE,
  type UpdateCheckResult,
  type UpdateCheckStatus,
} from './updateChecker';
import type { KotoLogStore } from '../../state/useKotoLogStore';
import type { AchievementProgress, AppTheme, LanguageCode, PersistedState } from '../../shared/types/immersion';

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

const THEME_OPTIONS: readonly { id: AppTheme; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'midnight', label: 'Midnight' },
  { id: 'light', label: 'Light' },
] as const;

const APP_ICON_OPTIONS: readonly {
  id: AppIconKey;
  label: string;
  bg: string;
  kColor: string;
  border: string;
}[] = [
  { id: 'default', label: 'Default', bg: '#0E1525', kColor: '#38BDF8', border: '#38BDF8' },
  { id: 'light', label: 'Light', bg: '#F8FAFC', kColor: '#0284C7', border: '#94A3B8' },
  { id: 'midnight', label: 'Midnight', bg: '#03060D', kColor: '#60A5FA', border: '#3B82F6' },
  { id: 'sakura', label: 'Sakura', bg: '#23132E', kColor: '#F472B6', border: '#EC4899' },
] as const;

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
  const [showPermissionPrompt, setShowPermissionPrompt] = useState(false);
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);
  const [overlayGranted, setOverlayGranted] = useState<boolean>(() => getInitialOverlayPermission());
  const [overlayNotice, setOverlayNotice] = useState<string | null>(null);
  const [batteryExempt, setBatteryExempt] = useState<boolean>(() =>
    getInitialBatteryOptimizationIgnored(),
  );
  const [batteryNotice, setBatteryNotice] = useState<string | null>(null);
  const [dndGranted, setDndGranted] = useState<boolean>(() => getInitialDndPermission());
  const [dndNotice, setDndNotice] = useState<string | null>(null);
  const [activeAppIcon, setActiveAppIcon] = useState<AppIconKey>(() => getInitialAppIcon());
  const [appIconNotice, setAppIconNotice] = useState<string | null>(null);
  const [updateStatus, setUpdateStatus] = useState<UpdateCheckStatus>('idle');
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [apkDownload, setApkDownload] = useState<ApkDownloadProgress | null>(null);
  const [backupNotice, setBackupNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const pickIntentRef = useRef<'backup' | 'youtube'>('backup');
  const [pendingYouTube, setPendingYouTube] = useState<{
    fileName: string;
    entries: YouTubeWatchEntry[];
    channels: YouTubeChannelSummary[];
  } | null>(null);
  const [cloudEmail, setCloudEmail] = useState<string>('');
  const [cloudSignedIn, setCloudSignedIn] = useState<boolean>(false);
  const [cloudDraftEmail, setCloudDraftEmail] = useState<string>('');
  const [cloudDraftPassword, setCloudDraftPassword] = useState<string>('');
  const [cloudBusy, setCloudBusy] = useState<boolean>(false);
  const [cloudNotice, setCloudNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [cloudToast, setCloudToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const cloudToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showCloudToast = (text: string, tone: 'success' | 'error' = 'success') => {
    if (cloudToastTimerRef.current !== null) {
      clearTimeout(cloudToastTimerRef.current);
      cloudToastTimerRef.current = null;
    }
    setCloudToast({ text, tone });
    cloudToastTimerRef.current = setTimeout(() => {
      setCloudToast(null);
      cloudToastTimerRef.current = null;
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (cloudToastTimerRef.current !== null) {
        clearTimeout(cloudToastTimerRef.current);
        cloudToastTimerRef.current = null;
      }
    };
  }, []);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    exportedAt: string | null;
    state: PersistedState;
  } | null>(null);
  const [showOemGuide, setShowOemGuide] = useState(false);
  const [goalLanguage, setGoalLanguage] = useState<LanguageCode>(store.selectedLanguage);
  const installedAppVersion = getInstalledAppVersion();
  const appEnv = getAppEnvironment();
  const activeGoalMinutes = store.getDailyGoalForLanguage(goalLanguage);

  const rarityMeta = RARITY_META[activeTitle.rarity];
  const { settings, updateSettings } = store;
  const isLight = settings.theme === 'light';
  const backIconColor = isLight ? '#0f172a' : '#f8fafc';
  const permissionGranted = settings.notificationPermission === 'granted';

  const handleCheckUpdate = async () => {
    if (updateStatus === 'checking') return;
    setUpdateStatus('checking');
    const result = await checkForAppUpdate(installedAppVersion);
    setUpdateResult(result);
    setUpdateStatus(result.status);
  };

  useApkDownloadProgressListener((evt) => {
    setApkDownload(evt);
  });

  useEffect(() => {
    cloudAuthGetUser();
  }, []);

  useCloudSyncListeners({
    onAuthState: (signedIn, email, message) => {
      setCloudBusy(false);
      setCloudSignedIn(signedIn);
      setCloudEmail(email);
      if (signedIn) {
        store.setAuthMode('cloud');
        setCloudDraftPassword('');
        setCloudNotice(null);
        if (!authOpen && message && message !== 'Terhubung') {
          showCloudToast(message, 'success');
        }
      } else if (message && message.includes('keluar')) {
        store.setAuthMode('offline');
        setCloudNotice(null);
        setShowLogoutConfirm(false);
        onLoggedOut?.();
      }
    },
    onPullResult: (ok, stateJson, updatedAt, message) => {
      if (!ok) {
        setCloudBusy(false);
        setCloudNotice(null);
        showCloudToast(message || 'Gagal menarik data cloud.', 'error');
        return;
      }
      const snapshot = store.getPersistedStateSnapshot();
      const merged = resolveCloudSyncMerge(snapshot, stateJson);
      if (merged.addedFromCloud > 0) {
        store.importBackupState(merged.state, 'merge');
      }
      if (updatedAt) {
        updateSettings({ lastCloudSyncAt: updatedAt });
      }
      const pushed = cloudSyncPush(
        merged.serializedForCloud,
        merged.state.logs.length,
        CURRENT_STORAGE_SCHEMA_VERSION,
      );
      if (!pushed) {
        setCloudBusy(false);
        setCloudNotice(null);
        showCloudToast('Sinkronisasi cloud hanya tersedia pada aplikasi Android.', 'error');
      }
    },
    onPushResult: (ok, updatedAt, message) => {
      setCloudBusy(false);
      setCloudNotice(null);
      if (ok) {
        updateSettings({ lastCloudSyncAt: updatedAt || new Date().toISOString() });
      }
      showCloudToast(
        message || (ok ? 'Sinkronisasi ke cloud berhasil.' : 'Gagal menyimpan ke cloud.'),
        ok ? 'success' : 'error',
      );
    },
  });

  const handleCloudAuth = (mode: 'signin' | 'signup') => {
    if (cloudBusy) return;
    const valid = validateCloudAuthInput(cloudDraftEmail, cloudDraftPassword, mode);
    if (!valid.ok) {
      setCloudNotice({ text: valid.error || 'Input tidak valid.', tone: 'error' });
      return;
    }
    setCloudBusy(true);
    setCloudNotice(null);
    const ok =
      mode === 'signin'
        ? cloudAuthSignIn(valid.email, valid.password)
        : cloudAuthSignUp(valid.email, valid.password);
    if (!ok) {
      setCloudBusy(false);
      setCloudNotice({
        text: 'Cloud Sync (Firebase Auth) hanya tersedia pada aplikasi Android.',
        tone: 'error',
      });
    }
  };

  const handleCloudSyncNow = () => {
    if (cloudBusy) return;
    setCloudBusy(true);
    setCloudNotice(null);
    const ok = cloudSyncPull();
    if (!ok) {
      setCloudBusy(false);
      showCloudToast('Sinkronisasi cloud hanya tersedia pada aplikasi Android.', 'error');
    }
  };

  const handleCloudSignOut = () => {
    if (cloudBusy) return;
    setShowLogoutConfirm(true);
  };

  const handleConfirmCloudSignOut = () => {
    if (cloudBusy) return;
    setShowLogoutConfirm(false);
    setCloudBusy(true);
    setCloudNotice(null);
    const ok = cloudAuthSignOut();
    if (!ok) {
      setCloudBusy(false);
      setCloudSignedIn(false);
      setCloudEmail('');
      store.setAuthMode('offline');
      onLoggedOut?.();
    }
  };

  useBackupEventsListener({
    onExportResult: (ok, message) => {
      setBackupNotice({ text: message || (ok ? 'Backup siap dibagikan.' : 'Ekspor gagal.'), tone: ok ? 'success' : 'error' });
    },
    onFilePicked: (ok, fileName, contentOrError) => {
      if (!ok) {
        setBackupNotice({ text: contentOrError || 'Gagal membaca file.', tone: 'error' });
        return;
      }
      if (pickIntentRef.current === 'youtube') {
        const parsedYt = parseYouTubeTakeoutJson(contentOrError);
        if (!parsedYt.ok) {
          setBackupNotice({ text: parsedYt.error, tone: 'error' });
          return;
        }
        setBackupNotice(null);
        setPendingYouTube({
          fileName: fileName || 'watch-history.json',
          entries: parsedYt.entries,
          channels: parsedYt.channels,
        });
        return;
      }
      const parsed = parseBackupJson(contentOrError);
      if (!parsed.ok) {
        setBackupNotice({ text: parsed.error, tone: 'error' });
        return;
      }
      setBackupNotice(null);
      setPendingImport({
        fileName: fileName || 'backup.json',
        exportedAt: parsed.exportedAt,
        state: parsed.state,
      });
    },
  });

  const handleExportJson = () => {
    const fileName = buildBackupFilename('json');
    const json = buildJsonBackup(store.getPersistedStateSnapshot());
    const launched = exportSystemBackupFile(fileName, 'application/json', json);
    if (!launched) {
      setBackupNotice({
        text: 'Fitur ekspor file hanya tersedia pada aplikasi Android.',
        tone: 'error',
      });
    }
  };

  const handleExportCsv = () => {
    const fileName = buildBackupFilename('csv');
    const csv = buildCsvExport(store.logs);
    const launched = exportSystemBackupFile(fileName, 'text/csv', csv);
    if (!launched) {
      setBackupNotice({
        text: 'Fitur ekspor CSV hanya tersedia pada aplikasi Android.',
        tone: 'error',
      });
    }
  };

  const handleImportPick = () => {
    pickIntentRef.current = 'backup';
    const launched = pickSystemBackupFile();
    if (!launched) {
      setBackupNotice({
        text: 'Fitur impor backup hanya tersedia pada aplikasi Android.',
        tone: 'error',
      });
    }
  };

  const handleYouTubeImportPick = () => {
    pickIntentRef.current = 'youtube';
    const launched = pickSystemBackupFile();
    if (!launched) {
      setBackupNotice({
        text: 'Fitur impor YouTube Takeout hanya tersedia pada aplikasi Android.',
        tone: 'error',
      });
    }
  };

  const handleConfirmYouTubeImport = (logs: typeof store.logs) => {
    const snapshot = store.getPersistedStateSnapshot();
    const summary = store.importBackupState({ ...snapshot, logs }, 'merge');
    setPendingYouTube(null);
    const skippedNote =
      summary.skippedDuplicates > 0 ? ` (${summary.skippedDuplicates} duplikat dilewati)` : '';
    setBackupNotice({
      text: `YouTube Takeout: ${summary.addedLogs} sesi ditambahkan${skippedNote}.`,
      tone: 'success',
    });
  };

  const handleConfirmImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    const summary = store.importBackupState(pendingImport.state, mode);
    setPendingImport(null);
    if (mode === 'merge') {
      const skippedNote =
        summary.skippedDuplicates > 0 ? ` (${summary.skippedDuplicates} duplikat dilewati)` : '';
      setBackupNotice({
        text: `Berhasil menggabungkan ${summary.addedLogs} sesi baru${skippedNote}.`,
        tone: 'success',
      });
    } else {
      setBackupNotice({
        text: `Data berhasil dipulihkan (${summary.totalLogs} sesi).`,
        tone: 'success',
      });
    }
  };

  const handleOpenDownload = () => {
    const targetUrl = updateResult?.downloadUrl || updateResult?.releaseUrl || GITHUB_RELEASES_PAGE;
    if (
      updateResult?.status === 'update_available' &&
      targetUrl.toLowerCase().endsWith('.apk')
    ) {
      if (apkDownload?.status === 'downloading') return;
      const versionLabel = updateResult.latestVersion ?? 'latest';
      const started = downloadAndInstallSystemApk(targetUrl, `kotolog-v${versionLabel}.apk`);
      if (started) {
        setApkDownload({
          status: 'downloading',
          progress: 0,
          message: 'Menyiapkan unduhan pembaruan...',
        });
        return;
      }
    }
    openExternalUrl(targetUrl);
  };

  const handleNotificationSwitchTap = () => {
    if (!permissionGranted) {
      if (requestSystemNotificationPermission()) {
        setPermissionNotice(null);
      } else {
        setShowPermissionPrompt(true);
        setPermissionNotice(null);
      }
    } else {
      // Cannot be turned off in-app once OS permission is granted
      setPermissionNotice('Izin aktif. Matikan melalui Pengaturan sistem perangkat.');
    }
  };

  useNotificationPermissionListener((granted) => {
    if (granted) {
      updateSettings({ notificationPermission: 'granted' });
      setPermissionNotice(null);
    } else {
      updateSettings({ notificationPermission: 'denied' });
      setPermissionNotice('Izin notifikasi belum diberikan.');
    }
  });

  useOverlayPermissionListener((granted) => {
    setOverlayGranted(granted);
    setOverlayNotice(granted ? null : 'Izin tampil di atas aplikasi lain belum diaktifkan.');
  });

  useBatteryOptimizationListener((granted) => {
    setBatteryExempt(granted);
    setBatteryNotice(
      granted
        ? null
        : 'Aktifkan izin latar belakang di pengaturan sistem agar notifikasi timer tidak terhenti.',
    );
  });

  useDndPermissionListener((granted) => {
    setDndGranted(granted);
    setDndNotice(
      granted ? null : 'Izin Jangan Ganggu (DND) belum diberikan di pengaturan sistem.',
    );
  });

  const handleFocusDndSwitchTap = () => {
    const next = !settings.focusDndEnabled;
    updateSettings({ focusDndEnabled: next });
    if (next && !dndGranted) {
      if (requestSystemDndPermission()) {
        setDndNotice('Berikan izin Jangan Ganggu agar Mode Fokus dapat menyenyapkan notifikasi.');
      } else {
        setDndNotice('Fitur DND otomatis hanya aktif di perangkat Android.');
      }
    } else {
      setDndNotice(null);
    }
  };

  const handleSelectAppIcon = (iconKey: AppIconKey) => {
    setActiveAppIcon(iconKey);
    const label = APP_ICON_OPTIONS.find((item) => item.id === iconKey)?.label ?? 'Default';
    if (setSystemAppIcon(iconKey)) {
      setAppIconNotice(
        `Ikon diubah ke ${label}. Launcher Android akan memperbarui ikon dalam beberapa detik.`,
      );
    } else {
      setAppIconNotice('Penggantian ikon launcher hanya tersedia di aplikasi Android.');
    }
  };

  const handleOverlaySwitchTap = () => {
    if (!overlayGranted) {
      if (requestSystemOverlayPermission()) {
        setOverlayNotice(null);
      } else {
        setOverlayNotice('Pengaturan kapsul mengambang hanya tersedia di aplikasi Android.');
      }
    } else {
      setOverlayNotice('Izin aktif. Matikan melalui Pengaturan "Tampilkan di atas aplikasi lain".');
    }
  };

  const handleBatterySwitchTap = () => {
    if (!batteryExempt) {
      if (requestSystemBatteryOptimizationExemption()) {
        setBatteryNotice(null);
      } else {
        setBatteryNotice('Pengaturan izin latar belakang hanya tersedia di aplikasi Android.');
      }
    } else {
      setBatteryNotice('Izin aktif. Ubah melalui Pengaturan Baterai / Aplikasi di perangkat.');
    }
  };

  const handleAllowPermission = () => {
    updateSettings({ notificationPermission: 'granted' });
    setShowPermissionPrompt(false);
    setPermissionNotice(null);
  };

  return (
    <view className="SubScreen">
      <view className="SubHeader">
        <view className="IconButton" data-testid="profile-back-btn" bindtap={onBack}>
          <Icon name="back" size={22} color={backIconColor} />
        </view>
        <text className="SubHeader__title">Profil</text>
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
                <Icon name={activeTitle.icon} size={13} color={rarityMeta.color} />
                <text
                  className="EpicTitleBanner__text"
                  style={{ color: rarityMeta.color, textShadow: rarityMeta.textGlow }}
                >
                  {activeTitle.title.toUpperCase()}
                </text>
              </view>
            </view>

            <view className="ProfileActionsCol">
              <view className="SecondaryButton ProfileActionBtn" bindtap={onOpenEditProfile}>
                <text className="SecondaryButton__text">Edit Profile</text>
              </view>
              <view className="PrimaryButton ProfileActionBtn" bindtap={onOpenAchievements}>
                <text className="PrimaryButton__text">
                  {`Achievement (${unlockedCount}/${totalAchievements})`}
                </text>
              </view>
            </view>
          </view>

          {/* Card Target Harian per Bahasa */}
          <view className="Card">
            <text className="SectionTitle">Target Harian per Bahasa</text>
            <text className="MutedText">
              Atur target durasi imersi harian khusus untuk setiap bahasa
            </text>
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
            <text className="SectionTitle">Pengaturan Aplikasi</text>

            {/* Notifikasi (Background Timer + Pengingat) */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">Notifikasi</text>
                  <text className="MutedText">
                    {permissionGranted
                      ? 'Timer latar belakang & pengingat aktif'
                      : 'Aktifkan izin untuk timer latar belakang & pengingat'}
                  </text>
                </view>
                <view
                  data-testid="notification-permission-switch"
                  className={
                    permissionGranted
                      ? 'SwitchTrack SwitchTrack--on SwitchTrack--locked'
                      : 'SwitchTrack'
                  }
                  bindtap={handleNotificationSwitchTap}
                >
                  <view className={permissionGranted ? 'SwitchThumb SwitchThumb--on' : 'SwitchThumb'} />
                </view>
              </view>

              {permissionNotice && (
                <text className="PermissionNotice">{permissionNotice}</text>
              )}

              {permissionGranted && (
                <>
                  <view className="SettingSubRow">
                    <view className="SettingBlock__info">
                      <text className="SettingSubRow__label">Pengingat Harian</text>
                      <text className="MutedText">Kirim pengingat jika belum imersi</text>
                    </view>
                    <view
                      data-testid="daily-reminder-switch"
                      className={
                        settings.dailyReminderEnabled
                          ? 'SwitchTrack SwitchTrack--on'
                          : 'SwitchTrack'
                      }
                      bindtap={() =>
                        updateSettings({ dailyReminderEnabled: !settings.dailyReminderEnabled })
                      }
                    >
                      <view
                        className={
                          settings.dailyReminderEnabled
                            ? 'SwitchThumb SwitchThumb--on'
                            : 'SwitchThumb'
                        }
                      />
                    </view>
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
                      <view
                        data-testid="test-daily-reminder-btn"
                        className="SecondaryButton"
                        bindtap={() => {
                          if (sendTestDailyReminder()) {
                            setPermissionNotice('Notifikasi tes pengingat dikirim!');
                          } else {
                            setPermissionNotice(
                              'Tes notifikasi pengingat hanya tersedia di perangkat Android.',
                            );
                          }
                        }}
                      >
                        <text className="SecondaryButton__text">Kirim Tes Pengingat</text>
                      </view>
                    </>
                  )}
                </>
              )}
            </view>

            {/* Kapsul Timer Mengambang */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">Kapsul Timer Mengambang</text>
                  <text className="MutedText">
                    {overlayGranted
                      ? 'Aktif • Tampilkan pil timer mengambang saat aplikasi diminimize'
                      : 'Tampilkan pil timer mengambang saat aplikasi diminimize'}
                  </text>
                </view>
                <view
                  data-testid="overlay-permission-switch"
                  className={
                    overlayGranted ? 'SwitchTrack SwitchTrack--on SwitchTrack--locked' : 'SwitchTrack'
                  }
                  bindtap={handleOverlaySwitchTap}
                >
                  <view className={overlayGranted ? 'SwitchThumb SwitchThumb--on' : 'SwitchThumb'} />
                </view>
              </view>

              {overlayNotice && <text className="PermissionNotice">{overlayNotice}</text>}
            </view>

            {/* Izin Latar Belakang / Bebas Pembatasan Baterai */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">Jalankan di Latar Belakang</text>
                  <text className="MutedText">
                    {batteryExempt
                      ? 'Aktif • Notifikasi timer tetap berjalan meski ditutup dari Recent Apps'
                      : 'Bebaskan pembatasan baterai agar timer tetap hidup saat ditutup dari Recent Apps'}
                  </text>
                </view>
                <view
                  data-testid="battery-exemption-switch"
                  className={
                    batteryExempt ? 'SwitchTrack SwitchTrack--on SwitchTrack--locked' : 'SwitchTrack'
                  }
                  bindtap={handleBatterySwitchTap}
                >
                  <view className={batteryExempt ? 'SwitchThumb SwitchThumb--on' : 'SwitchThumb'} />
                </view>
              </view>

              {batteryNotice && <text className="PermissionNotice">{batteryNotice}</text>}

              <view
                data-testid="open-oem-guide-btn"
                className="OemTriggerRow"
                bindtap={() => setShowOemGuide(true)}
              >
                <view className="OemTriggerRow__info">
                  <text className="OemTriggerRow__title">
                    Diagnostik & Panduan ROM (Flyme / MIUI / ColorOS)
                  </text>
                  <text className="MutedText">
                    Cegah notifikasi timer mati saat aplikasi di-swipe dari Recent Apps
                  </text>
                </view>
                <text className="OemTriggerRow__cta">Panduan ▸</text>
              </view>
            </view>

            {/* Mode Fokus: Jangan Ganggu (DND) */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">Senyapkan saat Mode Fokus (DND)</text>
                  <text className="MutedText">
                    {settings.focusDndEnabled
                      ? dndGranted
                        ? 'Aktif • Notifikasi disenyapkan selama Mode Fokus'
                        : 'Aktif • Memerlukan izin Jangan Ganggu Android'
                      : 'Nonaktif • Notifikasi tetap berbunyi saat Mode Fokus'}
                  </text>
                </view>
                <view
                  data-testid="focus-dnd-switch"
                  className={settings.focusDndEnabled ? 'SwitchTrack SwitchTrack--on' : 'SwitchTrack'}
                  bindtap={handleFocusDndSwitchTap}
                >
                  <view
                    className={
                      settings.focusDndEnabled ? 'SwitchThumb SwitchThumb--on' : 'SwitchThumb'
                    }
                  />
                </view>
              </view>

              {dndNotice && <text className="PermissionNotice">{dndNotice}</text>}
            </view>

            {/* Bunyi Timer */}
            <view className="SettingBlock">
              <view className="RowBetween">
                <view className="SettingBlock__info">
                  <text className="SettingBlock__label">Bunyi Timer</text>
                  <text className="MutedText">
                    Bunyi singkat saat hitung mundur selesai atau sesi Live Timer disimpan
                  </text>
                </view>
                <view
                  data-testid="timer-sound-switch"
                  className={
                    settings.timerSoundEnabled ? 'SwitchTrack SwitchTrack--on' : 'SwitchTrack'
                  }
                  bindtap={() =>
                    updateSettings({ timerSoundEnabled: !settings.timerSoundEnabled })
                  }
                >
                  <view
                    className={
                      settings.timerSoundEnabled ? 'SwitchThumb SwitchThumb--on' : 'SwitchThumb'
                    }
                  />
                </view>
              </view>
            </view>

            {/* Tema */}
            <view className="SettingBlock">
              <view className="SettingBlock__info">
                <text className="SettingBlock__label">Tema</text>
                <text className="MutedText">Nuansa warna tampilan aplikasi</text>
              </view>
              <view className="SoftSegment">
                {THEME_OPTIONS.map((opt) => {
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

            {/* Ikon Aplikasi (Alternative & Themed) */}
            <view className="SettingBlock">
              <view className="SettingBlock__info">
                <text className="SettingBlock__label">Ikon Aplikasi</text>
                <text className="MutedText">
                  Pilih ikon launcher alternatif • Mendukung Themed Icon Android 13+
                </text>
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
                <text className="SettingBlock__label">Akhir Hari (End of Day)</text>
                <text className="MutedText">Batas pergantian hari untuk streak & log</text>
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
                <text className="SettingBlock__label">Akun & Sinkronisasi Cloud</text>
                <text className="MutedText">
                  {cloudSignedIn
                    ? 'Cadangkan dan sinkronkan progres imersi kamu antar perangkat.'
                    : 'Mode Offline aktif • Cadangkan data dengan akun cloud'}
                </text>
              </view>

              {!cloudSignedIn ? (
                <view className="OfflineWarningCard" data-testid="profile-offline-warning">
                  <text className="OfflineWarningCard__title">Mode Offline Aktif</text>
                  <text className="OfflineWarningCard__desc">
                    Data imersi kamu saat ini hanya disimpan di perangkat ini. Masuk atau daftar akun agar data aman dan tidak hilang saat ganti HP atau uninstall aplikasi.
                  </text>
                  <view
                    data-testid="profile-open-auth-btn"
                    className="PrimaryButton OfflineWarningCard__btn"
                    bindtap={() => {
                      setCloudNotice(null);
                      onOpenAuth();
                    }}
                  >
                    <text className="PrimaryButton__text">Masuk / Daftar Akun</text>
                  </view>
                </view>
              ) : (
                <>
                  <view className="CloudConnectedInfo">
                    <view className="CloudConnectedDot" />
                    <text className="CloudConnectedInfo__text">
                      {`Terhubung: ${cloudEmail} • ${formatSyncTimestamp(settings.lastCloudSyncAt)}`}
                    </text>
                  </view>
                  <view
                    data-testid="cloud-sync-btn"
                    className="PrimaryButton CloudSyncSingleBtn"
                    bindtap={handleCloudSyncNow}
                  >
                    <text className="PrimaryButton__text">
                      {cloudBusy ? 'Menyinkron...' : 'Sync Sekarang'}
                    </text>
                  </view>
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
            </view>

            {/* Backup & Restore Data (Lokal JSON / CSV) */}
            <view className="SettingBlock">
              <view className="SettingBlock__info">
                <text className="SettingBlock__label">Backup & Restore Data</text>
                <text className="MutedText">
                  {`${store.logs.length} sesi tersimpan • Ekspor JSON/CSV atau pulihkan cadangan lokal`}
                </text>
              </view>
              <view className="BackupActionRow">
                <view
                  data-testid="backup-export-json-btn"
                  className="SecondaryButton ButtonFlex"
                  bindtap={handleExportJson}
                >
                  <text className="SecondaryButton__text">Export JSON</text>
                </view>
                <view
                  data-testid="backup-export-csv-btn"
                  className="SecondaryButton ButtonFlex"
                  bindtap={handleExportCsv}
                >
                  <text className="SecondaryButton__text">Export CSV</text>
                </view>
              </view>
              <view
                data-testid="backup-import-btn"
                className="SecondaryButton BackupImportBtn"
                bindtap={handleImportPick}
              >
                <text className="SecondaryButton__text">Import Backup (.json)</text>
              </view>
              <view
                data-testid="profile-import-youtube-btn"
                className="SecondaryButton BackupImportBtn"
                bindtap={handleYouTubeImportPick}
              >
                <text className="SecondaryButton__text">Impor YouTube Takeout (.json)</text>
              </view>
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
                  <text className="SettingBlock__label">Pembaruan Aplikasi</text>
                  <text className="MutedText">{`Versi terpasang: v${installedAppVersion}`}</text>
                </view>
                <view
                  data-testid="check-update-btn"
                  className="SecondaryButton UpdateCheckBtn"
                  bindtap={handleCheckUpdate}
                >
                  <text className="SecondaryButton__text">
                    {updateStatus === 'checking' ? 'Memeriksa...' : 'Cek Update'}
                  </text>
                </view>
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
                    <view
                      data-testid="download-update-btn"
                      className="PrimaryButton UpdateDownloadBtn"
                      bindtap={handleOpenDownload}
                    >
                      <text className="PrimaryButton__text">
                        {apkDownload?.status === 'downloading'
                          ? `Mengunduh... ${apkDownload.progress}%`
                          : 'Unduh & Pasang'}
                      </text>
                    </view>
                  )}
                  {updateResult.status === 'error' && (
                    <view
                      data-testid="open-releases-fallback-btn"
                      className="SecondaryButton UpdateDownloadBtn"
                      bindtap={handleOpenDownload}
                    >
                      <text className="SecondaryButton__text">Buka Halaman Rilis</text>
                    </view>
                  )}
                </view>
              )}
            </view>
          </view>

          {cloudSignedIn && (
            <view className="ProfileLogoutWrap">
              <view
                data-testid="cloud-signout-btn"
                className="DangerButton ProfileLogoutBtn"
                bindtap={handleCloudSignOut}
              >
                <text className="DangerButton__text">Logout</text>
              </view>
            </view>
          )}

          <view className="ProfileFooter">
            <text className="ProfileFooter__brand">KotoLog</text>
            <text className="ProfileFooter__tagline">Language Immersion Tracker</text>
            <text className="ProfileFooter__version">
              {appEnv === 'production'
                ? `Versi ${installedAppVersion}`
                : `Versi ${installedAppVersion} (${appEnv.toUpperCase()})`}
            </text>
          </view>
        </view>
      </scroll-view>

      {showPermissionPrompt && (
        <view className="ModalBackdrop">
          <view className="PermissionDialog">
            <text className="SectionTitle">Izinkan Notifikasi KotoLog?</text>
            <text className="MutedText">
              Diperlukan untuk menampilkan notifikasi timer imersi yang sedang berjalan di latar belakang serta pengingat harian.
            </text>
            <view className="ButtonRow">
              <view
                className="SecondaryButton ButtonFlex"
                bindtap={() => setShowPermissionPrompt(false)}
              >
                <text className="SecondaryButton__text">Tolak</text>
              </view>
              <view className="PrimaryButton ButtonFlex" bindtap={handleAllowPermission}>
                <text className="PrimaryButton__text">Izinkan</text>
              </view>
            </view>
          </view>
        </view>
      )}

      {pendingImport && (
        <view className="ModalBackdrop">
          <view className="PermissionDialog" data-testid="backup-import-dialog">
            <text className="SectionTitle">Pulihkan Backup Data?</text>
            <text className="MutedText">
              {`File: ${pendingImport.fileName} • ${pendingImport.state.logs.length} sesi${
                pendingImport.exportedAt
                  ? ` • Diekspor ${pendingImport.exportedAt.slice(0, 10)}`
                  : ''
              }`}
            </text>
            <text className="MutedText">
              Pilih Gabungkan untuk menambah sesi baru tanpa menghapus data saat ini, atau Ganti Semua untuk memulihkan penuh.
            </text>
            <view className="ButtonRow">
              <view
                data-testid="backup-import-merge-btn"
                className="PrimaryButton ButtonFlex"
                bindtap={() => handleConfirmImport('merge')}
              >
                <text className="PrimaryButton__text">Gabungkan</text>
              </view>
              <view
                data-testid="backup-import-replace-btn"
                className="SecondaryButton ButtonFlex BackupReplaceBtn"
                bindtap={() => handleConfirmImport('replace')}
              >
                <text className="BackupReplaceBtn__text">Ganti Semua</text>
              </view>
            </view>
            <view
              data-testid="backup-import-cancel-btn"
              className="SecondaryButton BackupCancelBtn"
              bindtap={() => setPendingImport(null)}
            >
              <text className="SecondaryButton__text">Batal</text>
            </view>
          </view>
        </view>
      )}

      {showLogoutConfirm && (
        <view
          className="ModalBackdrop ModalBackdrop--center"
          bindtap={() => setShowLogoutConfirm(false)}
        >
          <view
            className="PermissionDialog ConfirmDialog--enter"
            data-testid="logout-confirm-dialog"
            catchtap={() => {}}
          >
            <text className="SectionTitle">Keluar dari Akun?</text>
            <text className="MutedText">
              Data lokal di perangkat ini tetap aman, namun sinkronisasi cloud akan berhenti sampai kamu masuk kembali.
            </text>
            <view className="ButtonRow">
              <view
                data-testid="logout-cancel-btn"
                className="SecondaryButton ButtonFlex"
                bindtap={() => setShowLogoutConfirm(false)}
              >
                <text className="SecondaryButton__text">Batal</text>
              </view>
              <view
                data-testid="logout-confirm-btn"
                className="DangerButton ButtonFlex"
                bindtap={handleConfirmCloudSignOut}
              >
                <text className="DangerButton__text">Logout</text>
              </view>
            </view>
          </view>
        </view>
      )}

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

      {cloudToast && (
        <view
          data-testid="cloud-sync-toast"
          className={
            cloudToast.tone === 'error'
              ? 'AppToast AppToast--danger'
              : 'AppToast AppToast--success'
          }
        >
          <text className="AppToast__text">{cloudToast.text}</text>
        </view>
      )}
    </view>
  );
}
