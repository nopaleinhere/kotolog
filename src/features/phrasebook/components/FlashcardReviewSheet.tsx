import { useEffect, useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Icon } from '../../../shared/components/Icon';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { LANGUAGE_MAP } from '../../../shared/constants/immersion';
import { previewAnkiPronunciation } from '../../../shared/hooks/useAndroidBackHandler';
import { formatString, STRINGS } from '../../../shared/locales';
import { getLocalDateKey } from '../../../shared/services/analytics';
import {
  buildReviewQueue,
  computeSm2Review,
  type FlashcardRating,
  getDuePhraseCount,
  nextStatusForRating,
} from '../logic/flashcardReview';
import type { PhraseEntryPatch } from '../logic/phrasebook';
import type {
  AppTheme,
  LanguageCode,
  PhrasebookEntry,
} from '../../../shared/types/immersion';

interface FlashcardReviewSheetProps {
  visible: boolean;
  entries: PhrasebookEntry[];
  language?: LanguageCode;
  todayKey?: string;
  theme: AppTheme;
  onRateEntry: (id: string, patch: PhraseEntryPatch) => void;
  onClose: () => void;
}

export function FlashcardReviewSheet({
  visible,
  entries,
  language,
  todayKey,
  theme,
  onRateEntry,
  onClose,
}: FlashcardReviewSheetProps) {
  const effectiveToday = todayKey ?? getLocalDateKey(new Date(), 4);
  const [dueOnly, setDueOnly] = useState(true);
  const [queue, setQueue] = useState<PhrasebookEntry[]>([]);
  const [totalInitial, setTotalInitial] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const ttsColor = theme === 'light' ? '#0284c7' : '#38bdf8';
  const dueCount = getDuePhraseCount(entries, effectiveToday, language);

  useEffect(() => {
    if (!visible) return;
    const built = buildReviewQueue(entries, language, 30, effectiveToday, dueOnly);
    setQueue(built);
    setTotalInitial(built.length);
    setCompletedCount(0);
    setRevealed(false);
  }, [visible, language, dueOnly]);

  const currentCard = queue[0] ?? null;
  const percent =
    totalInitial > 0 ? Math.min(100, Math.round((completedCount / totalInitial) * 100)) : 0;

  const handlePlayTts = () => {
    if (!currentCard) return;
    previewAnkiPronunciation(currentCard.sentence, currentCard.language);
  };

  const handleRate = (rating: FlashcardRating) => {
    if (!currentCard) return;
    const sm2 = computeSm2Review(currentCard, rating, effectiveToday);
    onRateEntry(currentCard.id, {
      status: sm2.status,
      srsEaseFactor: sm2.srsEaseFactor,
      srsIntervalDays: sm2.srsIntervalDays,
      srsRepetitions: sm2.srsRepetitions,
      nextReviewAt: sm2.nextReviewAt,
    });
    setRevealed(false);

    if (rating === 'again') {
      setQueue((prev) => {
        if (prev.length <= 1) return prev;
        const [first, ...rest] = prev;
        return [...rest, { ...first, ...sm2, status: nextStatusForRating(rating) }];
      });
      return;
    }

    setCompletedCount((c) => c + 1);
    setQueue((prev) => prev.slice(1));
  };

  const goodPreview = currentCard
    ? computeSm2Review(currentCard, 'good', effectiveToday).srsIntervalDays
    : 1;
  const easyPreview = currentCard
    ? computeSm2Review(currentCard, 'easy', effectiveToday).srsIntervalDays
    : 4;

  return (
    <BottomSheet
      visible={visible}
      title={STRINGS.phrasebook.flashcard.sheetTitle}
      subtitle={
        totalInitial === 0
          ? STRINGS.phrasebook.flashcard.emptySubtitle
          : currentCard
            ? formatString(STRINGS.phrasebook.flashcard.progressSubtitle, {
                done: completedCount,
                total: totalInitial,
              })
            : STRINGS.phrasebook.flashcard.doneSubtitle
      }
      hideCloseButton
      elevated
      scrollable
      onClose={onClose}
      footer={
        <view className="ButtonRow">
          <AppButton
            variant="secondary"
            label={STRINGS.common.actions.close}
            onPress={onClose}
          />
          {currentCard && !revealed && (
            <AppButton
              variant="primary"
              testId="flashcard-reveal-btn"
              label={STRINGS.phrasebook.flashcard.revealBtn}
              onPress={() => setRevealed(true)}
            />
          )}
        </view>
      }
    >
      <view className="FlashcardBody">
        <view className="Segmented">
          <view
            className={dueOnly ? 'Segmented__item Segmented__item--active' : 'Segmented__item'}
            bindtap={() => setDueOnly(true)}
          >
            <text
              className={dueOnly ? 'Segmented__text Segmented__text--active' : 'Segmented__text'}
            >
              {formatString(STRINGS.phrasebook.flashcard.dueOnlyMode, { count: dueCount })}
            </text>
          </view>
          <view
            className={!dueOnly ? 'Segmented__item Segmented__item--active' : 'Segmented__item'}
            bindtap={() => setDueOnly(false)}
          >
            <text
              className={!dueOnly ? 'Segmented__text Segmented__text--active' : 'Segmented__text'}
            >
              {STRINGS.phrasebook.flashcard.allCardsMode}
            </text>
          </view>
        </view>

        {totalInitial > 0 && (
          <ProgressBar
            percentage={percent}
            color={percent >= 100 ? '#34D399' : '#38BDF8'}
          />
        )}

        {!currentCard ? (
          <view className="FlashcardDoneBox">
            <text className="FlashcardDoneBox__title">
              {totalInitial === 0
                ? dueOnly && entries.length > 0
                  ? STRINGS.phrasebook.flashcard.dueEmptyTitle
                  : STRINGS.phrasebook.flashcard.emptyTitle
                : STRINGS.phrasebook.flashcard.doneTitle}
            </text>
            <text className="MutedText">
              {totalInitial === 0
                ? dueOnly && entries.length > 0
                  ? STRINGS.phrasebook.flashcard.dueEmptyDesc
                  : STRINGS.phrasebook.flashcard.emptyDesc
                : formatString(STRINGS.phrasebook.flashcard.doneDesc, {
                    done: completedCount,
                  })}
            </text>
          </view>
        ) : (
          <view className="FlashcardContainer">
            <view
              data-testid="flashcard-surface"
              className="FlashcardCard"
              bindtap={() => setRevealed((r) => !r)}
            >
              <view className="RowBetween">
                <view className="FlashcardCard__metaRow">
                  <text className="CardLabel">{LANGUAGE_MAP[currentCard.language].label}</text>
                  {currentCard.srsIntervalDays && currentCard.srsIntervalDays > 0 ? (
                    <text className="FlashcardCard__srsTag">
                      {formatString(STRINGS.phrasebook.flashcard.nextIntervalDays, {
                        days: currentCard.srsIntervalDays,
                      })}
                    </text>
                  ) : null}
                </view>
                <view
                  data-testid="flashcard-tts-btn"
                  className="CatalogIconBtn PhraseTtsBtn"
                  catchtap={handlePlayTts}
                >
                  <Icon name="play" size={14} color={ttsColor} />
                </view>
              </view>

              <text className="FlashcardCard__sentence">{currentCard.sentence}</text>

              {revealed ? (
                <view className="FlashcardCard__answer">
                  <text className="FlashcardCard__meaning">
                    {currentCard.meaning || STRINGS.phrasebook.flashcard.noMeaning}
                  </text>
                  {currentCard.sourceTitle && (
                    <text className="MutedText">
                      {formatString(STRINGS.phrasebook.flashcard.sourcePrefix, {
                        source: currentCard.sourceTitle,
                      })}
                    </text>
                  )}
                </view>
              ) : (
                <text className="FlashcardCard__hint">{STRINGS.phrasebook.flashcard.tapHint}</text>
              )}
            </view>

            {revealed && (
              <view className="FlashcardRatingRow">
                <view
                  data-testid="flashcard-rate-again"
                  className="FlashcardRateBtn FlashcardRateBtn--again"
                  bindtap={() => handleRate('again')}
                >
                  <text className="FlashcardRateBtn__text">
                    {STRINGS.phrasebook.flashcard.ratings.again}
                  </text>
                  <text className="FlashcardRateBtn__sub">
                    {formatString(STRINGS.phrasebook.flashcard.nextIntervalDays, { days: 1 })}
                  </text>
                </view>
                <view
                  data-testid="flashcard-rate-good"
                  className="FlashcardRateBtn FlashcardRateBtn--good"
                  bindtap={() => handleRate('good')}
                >
                  <text className="FlashcardRateBtn__text">
                    {STRINGS.phrasebook.flashcard.ratings.good}
                  </text>
                  <text className="FlashcardRateBtn__sub">
                    {formatString(STRINGS.phrasebook.flashcard.nextIntervalDays, { days: goodPreview })}
                  </text>
                </view>
                <view
                  data-testid="flashcard-rate-easy"
                  className="FlashcardRateBtn FlashcardRateBtn--easy"
                  bindtap={() => handleRate('easy')}
                >
                  <text className="FlashcardRateBtn__text">
                    {STRINGS.phrasebook.flashcard.ratings.easy}
                  </text>
                  <text className="FlashcardRateBtn__sub">
                    {formatString(STRINGS.phrasebook.flashcard.nextIntervalDays, { days: easyPreview })}
                  </text>
                </view>
              </view>
            )}
          </view>
        )}
      </view>
    </BottomSheet>
  );
}
