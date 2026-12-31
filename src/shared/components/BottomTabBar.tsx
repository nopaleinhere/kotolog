import type { AppTheme, TabId } from '../types/immersion';
import { STRINGS } from '../locales';
import { Icon, type IconName } from './Icon';

interface BottomTabBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  isTimerRunning: boolean;
  theme?: AppTheme;
}

export function BottomTabBar({
  activeTab,
  onSelectTab,
  isTimerRunning,
  theme = 'dark',
}: BottomTabBarProps) {
  const tabs: readonly { id: TabId; label: string; icon: IconName }[] = [
    { id: 'dashboard', label: STRINGS.navigation.tabs.dashboard, icon: 'home' },
    { id: 'track', label: STRINGS.navigation.tabs.track, icon: 'timer' },
    { id: 'history', label: STRINGS.navigation.tabs.history, icon: 'history' },
    { id: 'stats', label: STRINGS.navigation.tabs.stats, icon: 'stats' },
    { id: 'community', label: STRINGS.navigation.tabs.community, icon: 'compass' },
  ];
  const activeColor = theme === 'light' ? '#0284c7' : '#38bdf8';
  const inactiveColor = theme === 'light' ? '#64748b' : '#94a3b8';

  return (
    <view className="TabBar">
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        const showLiveDot = tab.id === 'track' && isTimerRunning;
        return (
          <view
            key={tab.id}
            className={active ? 'TabBar__item TabBar__item--active' : 'TabBar__item'}
            bindtap={() => onSelectTab(tab.id)}
          >
            <view className="TabBar__iconWrap">
              <Icon
                name={tab.icon}
                size={22}
                color={active ? activeColor : inactiveColor}
              />
              {showLiveDot && <view className="TabBar__liveDot" />}
            </view>
            <text className={active ? 'TabBar__label TabBar__label--active' : 'TabBar__label'}>
              {tab.label}
            </text>
          </view>
        );
      })}
    </view>
  );
}
