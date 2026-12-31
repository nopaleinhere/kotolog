import { useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { FormField } from '../../../shared/components/FormField';
import { OptionChips } from '../../../shared/components/OptionChips';
import { LANGUAGES } from '../../../shared/constants/immersion';
import { STRINGS } from '../../../shared/locales';
import type {
  ImmersionLog,
  LanguageCode,
  MediaLibraryItem,
} from '../../../shared/types/immersion';
import {
  buildMediaRecommendationPayload,
  computeLibraryItemAvgComprehension,
} from '../logic/communityRecommendations';

interface ShareRecommendationSheetProps {
  visible: boolean;
  authorName: string;
  defaultLanguage: LanguageCode;
  mediaTypes: readonly { id: string; label: string }[];
  libraryItems: readonly MediaLibraryItem[];
  logs: readonly ImmersionLog[];
  submitting: boolean;
  onSubmit: (payloadJson: string) => void;
  onClose: () => void;
}

const RATING_OPTIONS = ['1', '2', '3', '4', '5'].map((v) => ({ id: v, label: `★ ${v}` }));

export function ShareRecommendationSheet({
  visible,
  authorName,
  defaultLanguage,
  mediaTypes,
  libraryItems,
  logs,
  submitting,
  onSubmit,
  onClose,
}: ShareRecommendationSheetProps) {
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState<LanguageCode>(defaultLanguage);
  const [media, setMedia] = useState<string>(mediaTypes[0]?.id ?? 'anime');
  const [avgComp, setAvgComp] = useState<number>(3);
  const [note, setNote] = useState('');
  const [prefillKey, setPrefillKey] = useState(0);

  if (!visible) return null;

  const langOptions = LANGUAGES.map((l) => ({ id: l.id, label: l.label }));
  const mediaOptions = mediaTypes.slice(0, 10).map((m) => ({ id: m.id, label: m.label }));

  const handlePickLibrary = (item: MediaLibraryItem) => {
    setTitle(item.title);
    setLanguage(item.language);
    setMedia(item.media);
    setAvgComp(Math.max(1, Math.min(5, Math.round(computeLibraryItemAvgComprehension(item, logs)))));
    setPrefillKey((k) => k + 1);
  };

  const handleSubmit = () => {
    if (title.trim().length === 0) return;
    const payload = buildMediaRecommendationPayload({
      authorName,
      title,
      language,
      media,
      avgComprehension: avgComp,
      note,
    });
    onSubmit(JSON.stringify(payload));
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={STRINGS.community.recSheetTitle}
      subtitle={STRINGS.community.recSheetSubtitle}
      hideCloseButton
      scrollable
      testId="community-share-rec-sheet"
      footer={
        <>
          <AppButton
            variant="secondary"
            flex
            label={STRINGS.common.actions.cancel}
            onPress={onClose}
          />
          <AppButton
            variant="primary"
            flex
            disabled={submitting || title.trim().length === 0}
            testId="community-share-rec-submit"
            label={STRINGS.community.recSubmitBtn}
            onPress={handleSubmit}
          />
        </>
      }
    >
      <view className="CommunitySquadForm">
        {libraryItems.length > 0 && (
          <view className="CommunitySquadFieldGroup">
            <text className="MutedText">{STRINGS.community.recPickLibraryLabel}</text>
            <scroll-view scroll-x className="CommunityLangScroll">
              <view className="CommunityLangChipRow">
                {libraryItems.slice(0, 8).map((item) => (
                  <view
                    key={item.id}
                    className="CommunityLangChip"
                    bindtap={() => handlePickLibrary(item)}
                  >
                    <text className="CommunityLangChip__text">{item.title}</text>
                  </view>
                ))}
              </view>
            </scroll-view>
          </view>
        )}

        <FormField
          key={`rec-title-${prefillKey}`}
          label={STRINGS.community.recTitleLabel}
          placeholder={STRINGS.community.recTitlePlaceholder}
          defaultValue={title}
          onInput={setTitle}
          clearable
          testId="community-rec-title-input"
        />

        <view className="CommunitySquadFieldGroup">
          <text className="MutedText">{STRINGS.community.recLangLabel}</text>
          <OptionChips
            options={langOptions}
            value={language}
            onChange={(v) => setLanguage(v as LanguageCode)}
          />
        </view>

        <view className="CommunitySquadFieldGroup">
          <text className="MutedText">{STRINGS.community.recMediaLabel}</text>
          <OptionChips options={mediaOptions} value={media} onChange={setMedia} />
        </view>

        <view className="CommunitySquadFieldGroup">
          <text className="MutedText">{STRINGS.community.recCompInputLabel}</text>
          <OptionChips
            options={RATING_OPTIONS}
            value={String(Math.round(avgComp))}
            onChange={(v) => setAvgComp(Number(v) || 3)}
          />
        </view>

        <FormField
          label={STRINGS.community.recNoteLabel}
          placeholder={STRINGS.community.recNotePlaceholder}
          defaultValue={note}
          onInput={setNote}
          clearable
          testId="community-rec-note-input"
        />
      </view>
    </BottomSheet>
  );
}
