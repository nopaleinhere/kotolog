import backIcon from '../../assets/icons/back.png';
import cameraIcon from '../../assets/icons/camera.png';
import challengeTargetIcon from '../../assets/icons/challenge-target.png';
import compassIcon from '../../assets/icons/compass.png';
import crownIcon from '../../assets/icons/crown.png';
import editIcon from '../../assets/icons/edit.png';
import flameIcon from '../../assets/icons/flame.png';
import flaskIcon from '../../assets/icons/flask.png';
import globeIcon from '../../assets/icons/globe.png';
import historyIcon from '../../assets/icons/history.png';
import homeIcon from '../../assets/icons/home.png';
import mediaAnimeIcon from '../../assets/icons/media-anime.png';
import mediaAudioIcon from '../../assets/icons/media-audio.png';
import mediaBookIcon from '../../assets/icons/media-book.png';
import mediaCardsIcon from '../../assets/icons/media-cards.png';
import mediaGameIcon from '../../assets/icons/media-game.png';
import mediaLiveIcon from '../../assets/icons/media-live.png';
import mediaMangaIcon from '../../assets/icons/media-manga.png';
import mediaMovieIcon from '../../assets/icons/media-movie.png';
import mediaPodcastIcon from '../../assets/icons/media-podcast.png';
import mediaVideoIcon from '../../assets/icons/media-video.png';
import pauseIcon from '../../assets/icons/pause.png';
import playIcon from '../../assets/icons/play.png';
import prismIcon from '../../assets/icons/prism.png';
import resetIcon from '../../assets/icons/reset.png';
import shieldIcon from '../../assets/icons/shield.png';
import sparkIcon from '../../assets/icons/spark.png';
import squadIcon from '../../assets/icons/squad.png';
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
  | 'squad'
  | 'challenge-target'
  | 'media-anime'
  | 'media-movie'
  | 'media-video'
  | 'media-live'
  | 'media-podcast'
  | 'media-audio'
  | 'media-manga'
  | 'media-book'
  | 'media-game'
  | 'media-cards'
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
  squad: squadIcon,
  'challenge-target': challengeTargetIcon,
  'media-anime': mediaAnimeIcon,
  'media-movie': mediaMovieIcon,
  'media-video': mediaVideoIcon,
  'media-live': mediaLiveIcon,
  'media-podcast': mediaPodcastIcon,
  'media-audio': mediaAudioIcon,
  'media-manga': mediaMangaIcon,
  'media-book': mediaBookIcon,
  'media-game': mediaGameIcon,
  'media-cards': mediaCardsIcon,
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
