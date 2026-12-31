import backIcon from '../../assets/icons/back.png';
import cameraIcon from '../../assets/icons/camera.png';
import compassIcon from '../../assets/icons/compass.png';
import crownIcon from '../../assets/icons/crown.png';
import editIcon from '../../assets/icons/edit.png';
import flameIcon from '../../assets/icons/flame.png';
import flaskIcon from '../../assets/icons/flask.png';
import globeIcon from '../../assets/icons/globe.png';
import historyIcon from '../../assets/icons/history.png';
import homeIcon from '../../assets/icons/home.png';
import pauseIcon from '../../assets/icons/pause.png';
import playIcon from '../../assets/icons/play.png';
import prismIcon from '../../assets/icons/prism.png';
import resetIcon from '../../assets/icons/reset.png';
import shieldIcon from '../../assets/icons/shield.png';
import sparkIcon from '../../assets/icons/spark.png';
import statsIcon from '../../assets/icons/stats.png';
import swordsIcon from '../../assets/icons/swords.png';
import timerIcon from '../../assets/icons/timer.png';
import tomeIcon from '../../assets/icons/tome.png';
import trashIcon from '../../assets/icons/trash.png';
import trendDownIcon from '../../assets/icons/trend-down.png';
import trendUpIcon from '../../assets/icons/trend-up.png';
import tridentIcon from '../../assets/icons/trident.png';
import wingsIcon from '../../assets/icons/wings.png';

export type IconName =
  | 'home'
  | 'timer'
  | 'history'
  | 'stats'
  | 'flame'
  | 'crown'
  | 'compass'
  | 'spark'
  | 'shield'
  | 'trident'
  | 'prism'
  | 'tome'
  | 'flask'
  | 'wings'
  | 'swords'
  | 'back'
  | 'camera'
  | 'edit'
  | 'trash'
  | 'play'
  | 'pause'
  | 'reset'
  | 'globe'
  | 'trend-up'
  | 'trend-down';

const ICON_ASSETS: Record<IconName, string> = {
  home: homeIcon,
  timer: timerIcon,
  history: historyIcon,
  stats: statsIcon,
  flame: flameIcon,
  crown: crownIcon,
  compass: compassIcon,
  spark: sparkIcon,
  shield: shieldIcon,
  trident: tridentIcon,
  prism: prismIcon,
  tome: tomeIcon,
  flask: flaskIcon,
  wings: wingsIcon,
  swords: swordsIcon,
  back: backIcon,
  camera: cameraIcon,
  edit: editIcon,
  trash: trashIcon,
  play: playIcon,
  pause: pauseIcon,
  reset: resetIcon,
  globe: globeIcon,
  'trend-up': trendUpIcon,
  'trend-down': trendDownIcon,
};

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
}

export function Icon({ name, size = 22, color = '#94a3b8' }: IconProps) {
  return (
    <image
      src={ICON_ASSETS[name]}
      mode="aspectFit"
      tint-color={color}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}
