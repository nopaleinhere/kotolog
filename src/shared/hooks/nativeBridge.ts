import type { AppIconKey } from './useSystemPermissions';

export interface KotoLogNavigationNativeModule {
  setCanGoBack?: (canGoBack: boolean) => void;
  exitApp?: () => void;
  setSystemBars?: (statusBarColor: string, navigationBarColor: string, isLight: boolean) => void;
  requestNotificationPermission?: () => void;
  requestOverlayPermission?: () => void;
  requestBatteryOptimizationExemption?: () => void;
  requestDndPermission?: () => void;
  setFocusModeDnd?: (active: boolean) => void;
  playTimerSound?: (kind: 'complete' | 'save') => void;
  setAmbientSound?: (soundType: string, volume: number) => void;
  stopAmbientSound?: () => void;
  hideKeyboard?: () => void;
  setAppIcon?: (iconKey: AppIconKey) => void;
  fetchGitHubReleases?: (url: string) => void;
  fetchDictionaryLookup?: (url: string) => void;
  downloadAndInstallApk?: (url: string, fileName: string) => void;
  testDailyReminder?: () => void;
  exportBackupFile?: (fileName: string, mimeType: string, content: string) => void;
  pickBackupFile?: () => void;
  shareWrappedCard?: (payloadJson: string) => void;
  pickAvatar?: (source: 'gallery' | 'camera') => void;
  cloudAuthGetUser?: () => void;
  cloudAuthSignIn?: (email: string, password: string) => void;
  cloudAuthSignInWithProvider?: (provider: 'google' | 'github') => void;
  cloudAuthSignUp?: (email: string, password: string) => void;
  cloudAuthSignOut?: () => void;
  cloudSyncPull?: () => void;
  cloudSyncPush?: (stateJson: string, logCount: number, schemaVersion: number) => void;
  communitySyncPublicProfile?: (payloadJson: string) => void;
  communityFetchLeaderboard?: (language: string, period: string, mode: string) => void;
  communityFetchFeed?: () => void;
  communityCreatePost?: (payloadJson: string) => void;
  communityDeletePost?: (postId: string) => void;
  communityToggleCheer?: (postId: string, emoji: string) => void;
  communitySubmitReport?: (payloadJson: string) => void;
  communityFetchSquads?: () => void;
  communityCreateSquad?: (payloadJson: string) => void;
  communityJoinSquad?: (inviteCode: string) => void;
  communityLeaveSquad?: (squadId: string) => void;
  communityDeleteSquad?: (squadId: string) => void;
  communityFetchRecommendations?: () => void;
  communityCreateRecommendation?: (payloadJson: string) => void;
  communityDeleteRecommendation?: (recId: string) => void;
  checkAnkiDroidStatus?: () => void;
  requestAnkiDroidPermission?: () => void;
  sendToAnkiDroid?: (
    front: string,
    back: string,
    deckName: string,
    tagsCsv: string,
    languageCode: string,
    includeAudio: boolean,
    speechText: string,
  ) => void;
  openAnkiDroidApp?: () => void;
  previewAnkiPronunciation?: (text: string, languageCode: string) => void;
  checkMediaDetectPermission?: () => void;
  openMediaDetectSettings?: () => void;
  scanActiveMedia?: () => void;
  checkShadowingStatus?: () => void;
  requestShadowingMicPermission?: () => void;
  startShadowingRecord?: (languageCode: string) => void;
  stopShadowingRecord?: () => void;
  playShadowingTake?: () => void;
  playShadowingTakeWithOptions?: (speed: number, fileName: string) => void;
  saveShadowingFavoriteTake?: (fileName: string) => void;
  deleteShadowingFavoriteTake?: (fileName: string) => void;
  stopShadowingPlay?: () => void;
  deleteShadowingTake?: () => void;
  openExternalUrl?: (url: string) => void;
  openOemBackgroundSettings?: (appDetailsOnly: boolean) => void;
  updateTimerNotification?: (
    active: boolean,
    running: boolean,
    elapsedSeconds: number,
    label: string,
    metaJson: string,
    isCountdown: boolean,
    countdownTargetSeconds: number,
  ) => void;
}

export function getNavigationModule(): KotoLogNavigationNativeModule | undefined {
  if (typeof NativeModules === 'undefined') return undefined;
  return NativeModules?.KotoLogNavigation as KotoLogNavigationNativeModule | undefined;
}
