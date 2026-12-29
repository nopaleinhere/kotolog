import { useEffect, useRef, useState } from '@lynx-js/react';

import { getAppEnvironment } from '../../../config/firebase';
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
  setSystemAppIcon,
  useApkDownloadProgressListener,
  useBackupEventsListener,
  useBatteryOptimizationListener,
  useCloudSyncListeners,
  useDndPermissionListener,
  useNotificationPermissionListener,
  useOverlayPermissionListener,
} from '../../../shared/hooks/useAndroidBackHandler';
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
import { resolveCloudSyncMerge, validateCloudAuthInput } from './cloudSync';
import { CURRENT_STORAGE_SCHEMA_VERSION } from '../../../shared/services/storageMigration';
import {
  checkForAppUpdate,
  getInstalledAppVersion,
  GITHUB_RELEASES_PAGE,
  type UpdateCheckResult,
  type UpdateCheckStatus,
} from './updateChecker';
import { formatString, STRINGS } from '../../../shared/locales';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { LanguageCode, PersistedState } from '../../../shared/types/immersion';

export const APP_ICON_OPTIONS: readonly {
  id: AppIconKey;
  label: string;
  bg: string;
  kColor: string;
  border: string;
}[] = [
  { id: 'default', label: STRINGS.profile.appIcons.default, bg: '#0E1525', kColor: '#38BDF8', border: '#38BDF8' },
  { id: 'light', label: STRINGS.profile.appIcons.light, bg: '#F8FAFC', kColor: '#0284C7', border: '#94A3B8' },
  { id: 'midnight', label: STRINGS.profile.appIcons.midnight, bg: '#03060D', kColor: '#60A5FA', border: '#3B82F6' },
  { id: 'sakura', label: STRINGS.profile.appIcons.sakura, bg: '#23132E', kColor: '#F472B6', border: '#EC4899' },
] as const;

export interface UseProfileControllerOptions {
  store: KotoLogStore;
  authOpen?: boolean;
  onLoggedOut?: () => void;
}

export function useProfileController({
  store,
  authOpen = false,
  onLoggedOut,
}: UseProfileControllerOptions) {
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
  const { settings, updateSettings } = store;
  const permissionGranted = settings.notificationPermission === 'granted';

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
        if (!authOpen && message && message !== STRINGS.profile.notices.cloudConnected) {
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
        showCloudToast(message || STRINGS.profile.notices.cloudPullFailed, 'error');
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
        showCloudToast(STRINGS.profile.notices.cloudAndroidOnly, 'error');
      }
    },
    onPushResult: (ok, updatedAt, message) => {
      setCloudBusy(false);
      setCloudNotice(null);
      if (ok) {
        updateSettings({ lastCloudSyncAt: updatedAt || new Date().toISOString() });
      }
      showCloudToast(
        message ||
          (ok
            ? STRINGS.profile.notices.cloudPushSuccess
            : STRINGS.profile.notices.cloudPushFailed),
        ok ? 'success' : 'error',
      );
    },
  });

  const handleCloudAuth = (mode: 'signin' | 'signup') => {
    if (cloudBusy) return;
    const valid = validateCloudAuthInput(cloudDraftEmail, cloudDraftPassword, mode);
    if (!valid.ok) {
      setCloudNotice({
        text: valid.error || STRINGS.profile.notices.invalidInput,
        tone: 'error',
      });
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
        text: STRINGS.profile.notices.cloudAuthAndroidOnly,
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
      showCloudToast(STRINGS.profile.notices.cloudAndroidOnly, 'error');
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
      setBackupNotice({
        text:
          message ||
          (ok ? STRINGS.profile.notices.backupReady : STRINGS.profile.notices.backupExportFailed),
        tone: ok ? 'success' : 'error',
      });
    },
    onFilePicked: (ok, fileName, contentOrError) => {
      if (!ok) {
        setBackupNotice({
          text: contentOrError || STRINGS.profile.notices.fileReadFailed,
          tone: 'error',
        });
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
        text: STRINGS.profile.notices.exportFileAndroidOnly,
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
        text: STRINGS.profile.notices.exportCsvAndroidOnly,
        tone: 'error',
      });
    }
  };

  const handleImportPick = () => {
    pickIntentRef.current = 'backup';
    const launched = pickSystemBackupFile();
    if (!launched) {
      setBackupNotice({
        text: STRINGS.profile.notices.importBackupAndroidOnly,
        tone: 'error',
      });
    }
  };

  const handleYouTubeImportPick = () => {
    pickIntentRef.current = 'youtube';
    const launched = pickSystemBackupFile();
    if (!launched) {
      setBackupNotice({
        text: STRINGS.profile.notices.importYoutubeAndroidOnly,
        tone: 'error',
      });
    }
  };

  const handleConfirmYouTubeImport = (logs: typeof store.logs) => {
    const snapshot = store.getPersistedStateSnapshot();
    const summary = store.importBackupState({ ...snapshot, logs }, 'merge');
    setPendingYouTube(null);
    const skippedNote =
      summary.skippedDuplicates > 0
        ? formatString(STRINGS.profile.notices.skippedDuplicates, {
            count: summary.skippedDuplicates,
          })
        : '';
    setBackupNotice({
      text: formatString(STRINGS.profile.notices.youtubeImported, {
        added: summary.addedLogs,
        skipped: skippedNote,
      }),
      tone: 'success',
    });
  };

  const handleConfirmImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    const summary = store.importBackupState(pendingImport.state, mode);
    setPendingImport(null);
    if (mode === 'merge') {
      const skippedNote =
        summary.skippedDuplicates > 0
          ? formatString(STRINGS.profile.notices.skippedDuplicates, {
              count: summary.skippedDuplicates,
            })
          : '';
      setBackupNotice({
        text: formatString(STRINGS.profile.notices.backupMerged, {
          added: summary.addedLogs,
          skipped: skippedNote,
        }),
        tone: 'success',
      });
    } else {
      setBackupNotice({
        text: formatString(STRINGS.profile.notices.backupRestored, {
          total: summary.totalLogs,
        }),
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
          message: STRINGS.profile.notices.preparingUpdate,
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
      setPermissionNotice(STRINGS.profile.notices.notificationActiveHint);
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

  return {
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
  };
}
