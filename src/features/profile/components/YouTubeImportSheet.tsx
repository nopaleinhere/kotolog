import { useMemo, useState } from '@lynx-js/react';

import {
  AppButton,
  AppCard,
  BottomSheet,
  FormField,
  OptionChips,
} from '../../../shared/components';
import { LANGUAGES } from '../../../shared/constants/immersion';
import { formatString, STRINGS } from '../../../shared/locales';
import {
  convertYouTubeEntriesToLogs,
  filterYouTubeEntries,
  type YouTubeChannelSummary,
  type YouTubeScriptFilter,
  type YouTubeWatchEntry,
} from '../logic/youtubeTakeout';
import type { ImmersionLog, LanguageCode } from '../../../shared/types/immersion';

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
  const SCRIPT_FILTERS: readonly { id: YouTubeScriptFilter; label: string }[] = [
    { id: 'all', label: STRINGS.profile.youtubeImport.scripts.all },
    { id: 'ja', label: STRINGS.profile.youtubeImport.scripts.ja },
    { id: 'ko', label: STRINGS.profile.youtubeImport.scripts.ko },
    { id: 'zh', label: STRINGS.profile.youtubeImport.scripts.zh },
    { id: 'ar', label: STRINGS.profile.youtubeImport.scripts.ar },
  ];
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
          <AppButton
            variant="secondary"
            label={STRINGS.common.actions.cancel}
            onPress={onClose}
          />
          <AppButton
            variant="primary"
            label={formatString(STRINGS.profile.youtubeImport.confirmBtn, {
              count: filtered.length,
            })}
            testId="youtube-import-confirm-btn"
            onPress={handleImport}
          />
        </view>
      }
    >
      <view className="FilterBottomSheet__content">
        <AppCard variant="group" title={STRINGS.profile.youtubeImport.groupScript}>
          <OptionChips
            options={SCRIPT_FILTERS}
            value={scriptFilter}
            onChange={(id) => setScriptFilter(id)}
          />
        </AppCard>

        <AppCard variant="group" title={STRINGS.profile.youtubeImport.groupChannel}>
          <FormField
            placeholder={STRINGS.profile.youtubeImport.channelPlaceholder}
            maxLength={60}
            defaultValue={channelQuery}
            onInput={setChannelQuery}
          />
          {channels.length > 0 && (
            <OptionChips
              options={channels.slice(0, 10).map((ch) => ({
                id: ch.channelName,
                label: `${ch.channelName} (${ch.count})`,
              }))}
              selectedValues={selectedChannels}
              onToggle={toggleChannel}
            />
          )}
        </AppCard>

        <AppCard variant="group" title={STRINGS.profile.youtubeImport.groupSettings}>
          <text className="CardLabel">{STRINGS.profile.youtubeImport.fieldLanguage}</text>
          <OptionChips
            options={LANGUAGES.map((lang) => ({ id: lang.id, label: lang.label }))}
            value={targetLanguage}
            onChange={(id) => setTargetLanguage(id)}
          />
          <text className="CardLabel">{STRINGS.profile.youtubeImport.fieldDuration}</text>
          <OptionChips
            options={DURATION_PRESETS.map((min) => ({ id: String(min), label: `${min}m` }))}
            value={String(minutesPerVideo)}
            onChange={(id) => setMinutesPerVideo(Number(id))}
          />
          <text className="MutedText">
            {formatString(STRINGS.profile.youtubeImport.totalEstimate, {
              hours: Math.round(((filtered.length * minutesPerVideo) / 60) * 10) / 10,
              count: filtered.length,
            })}
          </text>
        </AppCard>
      </view>
    </BottomSheet>
  );
}
