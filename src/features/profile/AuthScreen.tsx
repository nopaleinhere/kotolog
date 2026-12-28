import { useEffect, useState } from '@lynx-js/react';

import githubIcon from '../../assets/icons/github.png';
import googleIcon from '../../assets/icons/google.png';
import { Icon } from '../../shared/components/Icon';
import {
  cloudAuthSignIn,
  cloudAuthSignInWithProvider,
  cloudAuthSignUp,
  useCloudSyncListeners,
} from '../../shared/hooks/useAndroidBackHandler';
import { validateCloudAuthInput } from './cloudSync';
import type { KotoLogStore } from '../../state/useKotoLogStore';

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
        text: 'Layanan akun hanya tersedia pada aplikasi Android.',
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
        text: `Login ${provider === 'google' ? 'Google' : 'GitHub'} hanya tersedia pada aplikasi Android.`,
        tone: 'error',
      });
    }
  };

  return (
    <view className="SubScreen AuthScreen" data-testid="auth-screen">
      {hasBackHeader && onBack && (
        <view className="SubHeader">
          <view className="IconButton" data-testid="auth-back-btn" bindtap={onBack}>
            <Icon name="back" size={22} color={backIconColor} />
          </view>
          <text className="SubHeader__title">Masuk / Daftar Akun</text>
          <view className="SubHeader__spacer" />
        </view>
      )}

      <scroll-view scroll-orientation="vertical" className="AuthScreen__scroll">
        <view className="AuthScreen__content">
          {/* Brand Header */}
          <view className="AuthHero">
            <view className="AuthHero__logo">
              <text className="AuthHero__logoText">K</text>
            </view>
            <text className="AuthHero__title">KotoLog</text>
            <text className="AuthHero__subtitle">
              Simpan progres imersimu di cloud biar aman anti hilang, bisa lanjut ngegas dari device mana aja.
            </text>
          </view>

          {/* Form Card */}
          <view className="Card AuthCard">
            <view className="StatsSegmentBar">
              <view
                data-testid="auth-tab-signin"
                className={
                  mode === 'signin'
                    ? 'StatsSegmentBar__item StatsSegmentBar__item--active'
                    : 'StatsSegmentBar__item'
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
                      ? 'StatsSegmentBar__text StatsSegmentBar__text--active'
                      : 'StatsSegmentBar__text'
                  }
                >
                  Masuk
                </text>
              </view>
              <view
                data-testid="auth-tab-signup"
                className={
                  mode === 'signup'
                    ? 'StatsSegmentBar__item StatsSegmentBar__item--active'
                    : 'StatsSegmentBar__item'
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
                      ? 'StatsSegmentBar__text StatsSegmentBar__text--active'
                      : 'StatsSegmentBar__text'
                  }
                >
                  Daftar
                </text>
              </view>
            </view>

            <view className="AuthFieldGroup">
              <view className="AuthFieldItem">
                <input
                  data-testid="auth-email-input"
                  className={emailError ? 'TextInput TextInput--error' : 'TextInput'}
                  default-value={email}
                  placeholder="Email"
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
                <input
                  data-testid="auth-password-input"
                  className={passwordError ? 'TextInput TextInput--error' : 'TextInput'}
                  type="password"
                  default-value={password}
                  placeholder="Kata sandi"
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

            <view
              data-testid="auth-submit-btn"
              className="PrimaryButton AuthSubmitBtn"
              bindtap={handleSubmit}
            >
              <text className="PrimaryButton__text">
                {busy ? 'Memproses...' : mode === 'signin' ? 'Masuk' : 'Daftar Akun'}
              </text>
            </view>

            <view className="AuthDividerRow">
              <view className="AuthDividerLine" />
              <text className="AuthDividerText">atau lanjutkan dengan</text>
              <view className="AuthDividerLine" />
            </view>

            <view className="AuthProviderStack">
              <view
                data-testid="auth-google-btn"
                className="SecondaryButton AuthProviderBtn"
                bindtap={() => handleOAuth('google')}
              >
                <view className="AuthProviderBtn__inner">
                  <image src={googleIcon} mode="aspectFit" className="AuthProviderIcon" />
                  <text className="SecondaryButton__text">Google</text>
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
                  <text className="SecondaryButton__text">GitHub</text>
                </view>
              </view>
            </view>
          </view>

          {/* Offline Mode Entry */}
          <view className="AuthOfflineBox">
            <view
              data-testid="auth-offline-btn"
              className="SecondaryButton AuthOfflineBtn"
              bindtap={() => {
                store.setAuthMode('offline');
                onContinueOffline();
              }}
            >
              <text className="SecondaryButton__text">Lanjutkan dalam Mode Offline</text>
            </view>
            <text className="AuthOfflineHint">
              Data hanya tersimpan lokal di perangkat ini jika tanpa akun.
            </text>
          </view>
        </view>
      </scroll-view>
    </view>
  );
}
