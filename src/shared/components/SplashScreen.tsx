import logoK from '../../assets/logo-k.png';
import { APP_NAME, APP_SUBTITLE } from '../constants/app';
import { formatString, STRINGS } from '../locales';
import { getInstalledAppVersion } from '../../features/profile/logic/updateChecker';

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

        <text className="SplashTitle">{APP_NAME}</text>
        <text className="SplashSubtitle">{APP_SUBTITLE}</text>

        <view className="SplashBar">
          <view className="SplashBar__fill" />
        </view>
      </view>

      <text className="SplashFooterVersion">
        {formatString(STRINGS.navigation.splash.versionLabel, {
          version: getInstalledAppVersion(),
        })}
      </text>
    </view>
  );
}
