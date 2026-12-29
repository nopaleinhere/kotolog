import { useEffect, useState } from '@lynx-js/react';

import { BottomSheet } from '../../../shared/components/BottomSheet';
import { Icon } from '../../../shared/components/Icon';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { LANGUAGE_MAP } from '../../../shared/constants/immersion';
import { previewAnkiPronunciation } from '../../../shared/hooks/useAndroidBackHandler';
import { formatString, STRINGS } from '../../../shared/locales';
import {
  buildReviewQueue,
  type FlashcardRating,
  nextStatusForRating,
} from '../logic/flashcardReview';
import type {
  AppTheme,
  LanguageCode,
  PhrasebookEntry,
  PhraseMasteryStatus,
} from '../../../shared/types/immersion';

interface FlashcardReviewSheetProps {
  visible: boolean;
  entries: PhrasebookEntry[];
  language?: LanguageCode;
  theme: AppTheme;
  onRateEntry: (id: string, status: PhraseMasteryStatus) => void;
  onClose: () => void;
}

export function FlashcardReviewSheet({
  visible,
  entries,
  language,
  theme,
  onRateEntry,
  onClose,
}: FlashcardReviewSheetProps) {
  const [queue, setQueue] = useState<PhrasebookEntry[]>([]);
  const [totalInitial, setTotalInitial] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const ttsColor = theme === 'light' ? '#0284c7' : '#38bdf8';

  useEffect(() => {
    if (!visible) return;
    const built = buildReviewQueue(entries, language);
    setQueue(built);
    setTotalInitial(built.length);
    setCompletedCount(0);
    setRevealed(false);
  }, [visible, language]);

  const currentCard = queue[0] ?? null;
  const percent =
    totalInitial > 0 ? Math.min(100, Math.round((completedCount / totalInitial) * 100)) : 0;

  const handlePlayTts = () => {
    if (!currentCard) return;
    previewAnkiPronunciation(currentCard.sentence, currentCard.language);
  };

  const handleRate = (rating: FlashcardRating) => {
    if (!currentCard) return;
    const nextStatus = nextStatusForRating(rating);
    onRateEntry(currentCard.id, nextStatus);
    setRevealed(false);

    if (rating === 'again') {
      setQueue((prev) => {
        if (prev.length <= 1) return prev;
        const [first, ...rest] = prev;
        return [...rest, { ...first, status: nextStatus }];
      });
      return;
    }

    setCompletedCount((c) => c + 1);
    setQueue((prev) => prev.slice(1));
  };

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
          <view className="SecondaryButton" bindtap={onClose}>
            <text className="SecondaryButton__text">{STRINGS.common.actions.close}</text>
          </view>
          {currentCard && !revealed && (
            <view
              data-testid="flashcard-reveal-btn"
              className="PrimaryButton"
              bindtap={() => setRevealed(true)}
            >
              <text className="PrimaryButton__text">{STRINGS.phrasebook.flashcard.revealBtn}</text>
            </view>
          )}
        </view>
      }
    >
      <view className="FlashcardBody">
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
                ? STRINGS.phrasebook.flashcard.emptyTitle
                : STRINGS.phrasebook.flashcard.doneTitle}
            </text>
            <text className="MutedText">
              {totalInitial === 0
                ? STRINGS.phrasebook.flashcard.emptyDesc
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
                <text className="CardLabel">{LANGUAGE_MAP[currentCard.language].label}</text>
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
                </view>
                <view
                  data-testid="flashcard-rate-good"
                  className="FlashcardRateBtn FlashcardRateBtn--good"
                  bindtap={() => handleRate('good')}
                >
                  <text className="FlashcardRateBtn__text">
                    {STRINGS.phrasebook.flashcard.ratings.good}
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
                </view>
              </view>
            )}
          </view>
        )}
      </view>
    </BottomSheet>
  );
}
