import { useMemo, useState } from '@lynx-js/react';

import { BottomSheet } from '../../shared/components/BottomSheet';
import { LANGUAGES } from '../../shared/constants/immersion';
import { formatString, STRINGS } from '../../shared/locales';
import {
  convertYouTubeEntriesToLogs,
  filterYouTubeEntries,
  type YouTubeChannelSummary,
  type YouTubeScriptFilter,
  type YouTubeWatchEntry,
} from './youtubeTakeout';
import type { ImmersionLog, LanguageCode } from '../../shared/types/immersion';

interface YouTubeImportSheetProps {
  visible: boolean;
  fileName: string;
  entries: YouTubeWatchEntry[];
  channels: YouTubeChannelSummary[];
  defaultLanguage: LanguageCode;
  endOfDayHour: number;
  onClose: () => void;
  onConfirmImport: (logs: ImmersionLog[]) => void;
}

const SCRIPT_FILTERS: readonly { id: YouTubeScriptFilter; label: string }[] = [
  { id: 'all', label: STRINGS.profile.youtubeImport.scripts.all },
  { id: 'ja', label: STRINGS.profile.youtubeImport.scripts.ja },
  { id: 'ko', label: STRINGS.profile.youtubeImport.scripts.ko },
  { id: 'zh', label: STRINGS.profile.youtubeImport.scripts.zh },
  { id: 'ar', label: STRINGS.profile.youtubeImport.scripts.ar },
];

const DURATION_PRESETS = [5, 10, 15, 20, 30] as const;

export function YouTubeImportSheet({
  visible,
  fileName,
  entries,
  channels,
  defaultLanguage,
  endOfDayHour,
  onClose,
  onConfirmImport,
}: YouTubeImportSheetProps) {
  const [scriptFilter, setScriptFilter] = useState<YouTubeScriptFilter>('all');
  const [channelQuery, setChannelQuery] = useState('');
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  const [targetLanguage, setTargetLanguage] = useState<LanguageCode>(defaultLanguage);
  const [minutesPerVideo, setMinutesPerVideo] = useState<number>(10);

  const filtered = useMemo(
    () => filterYouTubeEntries(entries, { channelQuery, selectedChannels, scriptFilter }),
    [entries, channelQuery, selectedChannels, scriptFilter],
  );

  const toggleChannel = (channelName: string) => {
    setSelectedChannels((prev) =>
      prev.includes(channelName)
        ? prev.filter((c) => c !== channelName)
        : [...prev, channelName],
    );
  };

  const handleImport = () => {
    if (filtered.length === 0) return;
    const logs = convertYouTubeEntriesToLogs(filtered, {
      language: targetLanguage,
      category: 'listening_active',
      minutesPerVideo,
      endOfDayHour,
    });
    onConfirmImport(logs);
  };

  return (
    <BottomSheet
      visible={visible}
      title={STRINGS.profile.youtubeImport.sheetTitle}
      subtitle={formatString(STRINGS.profile.youtubeImport.sheetSubtitle, {
        videos: entries.length,
        channels: channels.length,
        file: fileName,
      })}
      hideCloseButton
      elevated
      scrollable
      onClose={onClose}
      footer={
        <view className="ButtonRow">
          <view className="SecondaryButton" bindtap={onClose}>
            <text className="SecondaryButton__text">{STRINGS.common.actions.cancel}</text>
          </view>
          <view
            data-testid="youtube-import-confirm-btn"
            className="PrimaryButton"
            bindtap={handleImport}
          >
            <text className="PrimaryButton__text">
              {formatString(STRINGS.profile.youtubeImport.confirmBtn, {
                count: filtered.length,
              })}
            </text>
          </view>
        </view>
      }
    >
      <view className="FilterBottomSheet__content">
        <view className="FilterSection FilterGroupCard">
          <text className="FilterSection__title">
            {STRINGS.profile.youtubeImport.groupScript}
          </text>
          <view className="ChipGrid">
            {SCRIPT_FILTERS.map((opt) => (
              <view
                key={opt.id}
                className={scriptFilter === opt.id ? 'Chip Chip--active' : 'Chip'}
                bindtap={() => setScriptFilter(opt.id)}
              >
                <text
                  className={
                    scriptFilter === opt.id ? 'Chip__text Chip__text--active' : 'Chip__text'
                  }
                >
                  {opt.label}
                </text>
              </view>
            ))}
          </view>
        </view>

        <view className="FilterSection FilterGroupCard">
          <text className="FilterSection__title">
            {STRINGS.profile.youtubeImport.groupChannel}
          </text>
          <input
            className="TextInput"
            placeholder={STRINGS.profile.youtubeImport.channelPlaceholder}
            maxlength={60}
            default-value={channelQuery}
            bindinput={(e: { detail: { value: string } }) => setChannelQuery(e.detail.value)}
          />
          {channels.length > 0 && (
            <view className="ChipGrid">
              {channels.slice(0, 10).map((ch) => {
                const active = selectedChannels.includes(ch.channelName);
                return (
                  <view
                    key={ch.channelName}
                    className={active ? 'Chip Chip--active' : 'Chip'}
                    bindtap={() => toggleChannel(ch.channelName)}
                  >
                    <text className={active ? 'Chip__text Chip__text--active' : 'Chip__text'}>
                      {`${ch.channelName} (${ch.count})`}
                    </text>
                  </view>
                );
              })}
            </view>
          )}
        </view>

        <view className="FilterSection FilterGroupCard">
          <text className="FilterSection__title">
            {STRINGS.profile.youtubeImport.groupSettings}
          </text>
          <text className="CardLabel">{STRINGS.profile.youtubeImport.fieldLanguage}</text>
          <view className="ChipGrid">
            {LANGUAGES.map((lang) => (
              <view
                key={lang.id}
                className={targetLanguage === lang.id ? 'Chip Chip--active' : 'Chip'}
                bindtap={() => setTargetLanguage(lang.id)}
              >
                <text
                  className={
                    targetLanguage === lang.id ? 'Chip__text Chip__text--active' : 'Chip__text'
                  }
                >
                  {lang.label}
                </text>
              </view>
            ))}
          </view>
          <text className="CardLabel">{STRINGS.profile.youtubeImport.fieldDuration}</text>
          <view className="ChipGrid">
            {DURATION_PRESETS.map((min) => (
              <view
                key={min}
                className={minutesPerVideo === min ? 'Chip Chip--active' : 'Chip'}
                bindtap={() => setMinutesPerVideo(min)}
              >
                <text
                  className={
                    minutesPerVideo === min ? 'Chip__text Chip__text--active' : 'Chip__text'
                  }
                >
                  {`${min}m`}
                </text>
              </view>
            ))}
          </view>
          <text className="MutedText">
            {formatString(STRINGS.profile.youtubeImport.totalEstimate, {
              hours: Math.round(((filtered.length * minutesPerVideo) / 60) * 10) / 10,
              count: filtered.length,
            })}
          </text>
        </view>
      </view>
    </BottomSheet>
  );
}
