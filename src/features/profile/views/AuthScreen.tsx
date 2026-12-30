import { useEffect, useState } from '@lynx-js/react';

import githubIcon from '../../../assets/icons/github.png';
import googleIcon from '../../../assets/icons/google.png';
import logoK from '../../../assets/logo-k.png';
import { AppButton } from '../../../shared/components/AppButton';
import { IconButton } from '../../../shared/components/IconButton';
import { APP_NAME } from '../../../shared/constants/app';
import { formatString, STRINGS } from '../../../shared/locales';
import {
  cloudAuthSignIn,
  cloudAuthSignInWithProvider,
  cloudAuthSignUp,
  useCloudSyncListeners,
} from '../../../shared/hooks/useAndroidBackHandler';
import { validateCloudAuthInput } from '../logic/cloudSync';
import type { KotoLogStore } from '../../../state/useKotoLogStore';

interface AuthScreenProps {
  store: KotoLogStore;
  canGoBack?: boolean;
  onAuthenticated: () => void;
  onContinueOffline: () => void;
  onBack?: () => void;
}

export function AuthScreen({
  store,
  canGoBack = false,
  onAuthenticated,
  onContinueOffline,
  onBack,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [hasBackHeader, setHasBackHeader] = useState(canGoBack);

  useEffect(() => {
    if (canGoBack) {
      setHasBackHeader(true);
    }
  }, [canGoBack]);

  const isLight = store.settings.theme === 'light';
  const backIconColor = isLight ? '#0f172a' : '#f8fafc';

  useCloudSyncListeners({
    onAuthState: (signedIn, _userEmail, message) => {
      setBusy(false);
      if (signedIn) {
        store.setAuthMode('cloud');
        onAuthenticated();
      } else if (message) {
        setNotice({ text: message, tone: 'error' });
      }
    },
    onPullResult: () => {},
    onPushResult: () => {},
  });

  const handleSubmit = () => {
    if (busy) return;
    const valid = validateCloudAuthInput(email, password, mode);
    if (!valid.ok) {
      setEmailError(valid.emailError ?? null);
      setPasswordError(valid.passwordError ?? null);
      setNotice(null);
      return;
    }
    setEmailError(null);
    setPasswordError(null);
    setBusy(true);
    setNotice(null);
    const launched =
      mode === 'signin'
        ? cloudAuthSignIn(valid.email, valid.password)
        : cloudAuthSignUp(valid.email, valid.password);
    if (!launched) {
      setBusy(false);
      setNotice({
        text: STRINGS.profile.auth.androidOnly,
        tone: 'error',
      });
    }
  };

  const handleOAuth = (provider: 'google' | 'github') => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const launched = cloudAuthSignInWithProvider(provider);
    if (!launched) {
      setBusy(false);
      setNotice({
        text: formatString(STRINGS.profile.auth.providerAndroidOnly, {
          provider:
            provider === 'google'
              ? STRINGS.profile.auth.googleLabel
              : STRINGS.profile.auth.githubLabel,
        }),
        tone: 'error',
      });
    }
  };

  return (
    <view className="SubScreen AuthScreen" data-testid="auth-screen">
      <view className="AuthScreen__orb AuthScreen__orb--sky" />
      <view className="AuthScreen__orb AuthScreen__orb--indigo" />

      {hasBackHeader && onBack && (
        <view className="SubHeader AuthScreen__header">
          <IconButton
            variant="header"
            icon="back"
            iconSize={22}
            iconColor={backIconColor}
            testId="auth-back-btn"
            onPress={onBack}
          />
          <text className="SubHeader__title">{STRINGS.profile.auth.headerTitle}</text>
          <view className="SubHeader__spacer" />
        </view>
      )}

      <scroll-view scroll-orientation="vertical" className="AuthScreen__scroll">
        <view
          className={
            hasBackHeader && onBack
              ? 'AuthScreen__content'
              : 'AuthScreen__content AuthScreen__content--standalone'
          }
        >
          {/* Brand Header */}
          <view className="AuthHero">
            <view className="AuthHero__logoHalo">
              <view className="AuthHero__logoBox">
                <image src={logoK} mode="aspectFit" className="AuthHero__logoImg" />
              </view>
            </view>
            <text className="AuthHero__title">{APP_NAME}</text>
            <text className="AuthHero__subtitle">{STRINGS.profile.auth.heroSubtitle}</text>
          </view>

          {/* Form Card */}
          <view className="Card AuthCard">
            <view className="AuthModeTabs">
              <view
                data-testid="auth-tab-signin"
                className={
                  mode === 'signin'
                    ? 'AuthModeTabs__item AuthModeTabs__item--active'
                    : 'AuthModeTabs__item'
                }
                bindtap={() => {
                  setMode('signin');
                  setEmailError(null);
                  setPasswordError(null);
                  setNotice(null);
                }}
              >
                <text
                  className={
                    mode === 'signin'
                      ? 'AuthModeTabs__text AuthModeTabs__text--active'
                      : 'AuthModeTabs__text'
                  }
                >
                  {STRINGS.profile.auth.tabSignIn}
                </text>
              </view>
              <view
                data-testid="auth-tab-signup"
                className={
                  mode === 'signup'
                    ? 'AuthModeTabs__item AuthModeTabs__item--active'
                    : 'AuthModeTabs__item'
                }
                bindtap={() => {
                  setMode('signup');
                  setEmailError(null);
                  setPasswordError(null);
                  setNotice(null);
                }}
              >
                <text
                  className={
                    mode === 'signup'
                      ? 'AuthModeTabs__text AuthModeTabs__text--active'
                      : 'AuthModeTabs__text'
                  }
                >
                  {STRINGS.profile.auth.tabSignUp}
                </text>
              </view>
            </view>

            <view className="AuthFieldGroup">
              <view className="AuthFieldItem">
                <text className="CardLabel">{STRINGS.profile.auth.emailPlaceholder}</text>
                <input
                  data-testid="auth-email-input"
                  className={emailError ? 'TextInput TextInput--error' : 'TextInput'}
                  default-value={email}
                  placeholder={STRINGS.profile.auth.emailPlaceholder}
                  maxlength={80}
                  bindinput={(e) => {
                    setEmail(e.detail.value);
                    if (emailError) setEmailError(null);
                  }}
                />
                {emailError && (
                  <text data-testid="auth-email-error" className="FieldErrorText">
                    {emailError}
                  </text>
                )}
              </view>
              <view className="AuthFieldItem">
                <text className="CardLabel">{STRINGS.profile.auth.passwordPlaceholder}</text>
                <input
                  data-testid="auth-password-input"
                  className={passwordError ? 'TextInput TextInput--error' : 'TextInput'}
                  type="password"
                  default-value={password}
                  placeholder={STRINGS.profile.auth.passwordPlaceholder}
                  maxlength={64}
                  bindinput={(e) => {
                    setPassword(e.detail.value);
                    if (passwordError) setPasswordError(null);
                  }}
                />
                {passwordError && (
                  <text data-testid="auth-password-error" className="FieldErrorText">
                    {passwordError}
                  </text>
                )}
              </view>
            </view>

            {notice && (
              <text
                data-testid="auth-notice"
                className={
                  notice.tone === 'error'
                    ? 'BackupNotice BackupNotice--error'
                    : 'BackupNotice BackupNotice--success'
                }
              >
                {notice.text}
              </text>
            )}

            <AppButton
              variant="primary"
              className="AuthSubmitBtn"
              testId="auth-submit-btn"
              label={
                busy
                  ? STRINGS.profile.auth.submitting
                  : mode === 'signin'
                    ? STRINGS.profile.auth.submitSignIn
                    : STRINGS.profile.auth.submitSignUp
              }
              onPress={handleSubmit}
            />

            <view className="AuthDividerRow">
              <view className="AuthDividerLine" />
              <text className="AuthDividerText">{STRINGS.profile.auth.dividerText}</text>
              <view className="AuthDividerLine" />
            </view>

            <view className="AuthProviderRow">
              <view
                data-testid="auth-google-btn"
                className="SecondaryButton AuthProviderBtn"
                bindtap={() => handleOAuth('google')}
              >
                <view className="AuthProviderBtn__inner">
                  <image src={googleIcon} mode="aspectFit" className="AuthProviderIcon" />
                  <text className="SecondaryButton__text">{STRINGS.profile.auth.googleLabel}</text>
                </view>
              </view>
              <view
                data-testid="auth-github-btn"
                className="SecondaryButton AuthProviderBtn"
                bindtap={() => handleOAuth('github')}
              >
                <view className="AuthProviderBtn__inner">
                  <image
                    src={githubIcon}
                    mode="aspectFit"
                    tint-color={isLight ? '#0f172a' : '#f8fafc'}
                    className="AuthProviderIcon"
                  />
                  <text className="SecondaryButton__text">{STRINGS.profile.auth.githubLabel}</text>
                </view>
              </view>
            </view>
          </view>

          {/* Offline Mode Entry (only on initial launch, hidden when opened from Profile) */}
          {!hasBackHeader && (
            <view className="AuthOfflineBox">
              <AppButton
                variant="secondary"
                className="AuthOfflineBtn"
                testId="auth-offline-btn"
                label={STRINGS.profile.auth.offlineBtn}
                onPress={() => {
                  store.setAuthMode('offline');
                  onContinueOffline();
                }}
              />
              <text className="AuthOfflineHint">{STRINGS.profile.auth.offlineHint}</text>
            </view>
          )}
        </view>
      </scroll-view>
    </view>
  );
}
