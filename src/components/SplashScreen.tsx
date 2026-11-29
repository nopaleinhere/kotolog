import logoK from '../assets/logo-k.png';

interface SplashScreenProps {
  exiting?: boolean;
}

export function SplashScreen({ exiting = false }: SplashScreenProps) {
  return (
    <view className={exiting ? 'SplashScreen SplashScreen--exit' : 'SplashScreen'}>
      <view className="SplashLogoRing">
        <image src={logoK} mode="aspectFill" className="SplashLogo" />
      </view>
      <text className="SplashTitle">KotoLog</text>
      <text className="SplashSubtitle">Language Immersion Tracker</text>
      <view className="SplashBar">
        <view className="SplashBar__fill" />
      </view>
    </view>
  );
}
