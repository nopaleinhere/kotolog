import logoK from '../assets/logo-k.png';

interface SplashScreenProps {
  exiting?: boolean;
}

export function SplashScreen({ exiting = false }: SplashScreenProps) {
  return (
    <view className={exiting ? 'SplashScreen SplashScreen--exit' : 'SplashScreen'}>
      <view className="SplashOrb SplashOrb--1" />
      <view className="SplashOrb SplashOrb--2" />

      <view className="SplashCenter">
        <view className="SplashLogoHalo">
          <view className="SplashLogoBox">
            <image src={logoK} mode="aspectFit" className="SplashLogo" />
          </view>
        </view>

        <text className="SplashTitle">KotoLog</text>
        <text className="SplashSubtitle">Language Immersion Tracker</text>

        <view className="SplashBar">
          <view className="SplashBar__fill" />
        </view>
      </view>

      <text className="SplashFooterVersion">Versi 1.6.0-rc.1</text>
    </view>
  );
}
