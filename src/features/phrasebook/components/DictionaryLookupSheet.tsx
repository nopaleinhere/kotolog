import { useEffect, useMemo, useState } from '@lynx-js/react';

import {
  AppButton,
  BottomSheet,
  FormField,
  OptionChips,
} from '../../../shared/components';
import { LANGUAGE_MAP } from '../../../shared/constants/immersion';
import { fetchDictionaryLookupNative } from '../../../shared/hooks/useAndroidBackHandler';
import { formatString, STRINGS } from '../../../shared/locales';
import {
  buildDictionaryLookupUrl,
  type DictionaryDefinitionItem,
  extractLookupTokens,
  parseDictionaryResponse,
} from '../logic/dictionaryLookup';
import type { LanguageCode } from '../../../shared/types/immersion';

interface DictionaryLookupSheetProps {
  visible: boolean;
  initialQuery: string;
  language: LanguageCode;
  onClose: () => void;
}

export function DictionaryLookupSheet({
  visible,
  initialQuery,
  language,
  onClose,
}: DictionaryLookupSheetProps) {
  const [query, setQuery] = useState(initialQuery);
  const [inputKey, setInputKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<DictionaryDefinitionItem[]>([]);
  const [activeSourceLabel, setActiveSourceLabel] = useState('');

  const tokens = useMemo(
    () => extractLookupTokens(initialQuery, language),
    [initialQuery, language],
  );

  const runLookup = async (rawTerm: string) => {
    const clean = rawTerm.trim();
    if (!clean) {
      setError(STRINGS.phrasebook.dictionary.errors.emptyQuery);
      return;
    }
    const { source, url } = buildDictionaryLookupUrl(clean, language);
    setActiveSourceLabel(
      source === 'jisho'
        ? 'Jisho.org'
        : source === 'dictionaryapi'
          ? 'DictionaryAPI'
          : 'Wiktionary',
    );
    setLoading(true);
    setError('');
    setResults([]);

    const response = await fetchDictionaryLookupNative(url);
    setLoading(false);

    if (!response) {
      setError(STRINGS.phrasebook.dictionary.errors.androidOnly);
      return;
    }
    if (response.status === 404) {
      setError(
        formatString(STRINGS.phrasebook.dictionary.errors.notFound, { query: clean }),
      );
      return;
    }
    if (response.status < 200 || response.status >= 300) {
      setError(STRINGS.phrasebook.dictionary.errors.networkError);
      return;
    }

    const parsed = parseDictionaryResponse(source, response.body, language, clean);
    if (parsed.length === 0) {
      setError(
        formatString(STRINGS.phrasebook.dictionary.errors.noDefinition, { query: clean }),
      );
      return;
    }
    setResults(parsed);
  };

  useEffect(() => {
    if (!visible) return;
    const starter = tokens[0] ?? initialQuery.trim();
    setQuery(starter);
    setInputKey((k) => k + 1);
    setResults([]);
    setError('');
    if (starter.length > 0) {
      void runLookup(starter);
    }
  }, [visible, initialQuery, language]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={STRINGS.phrasebook.dictionary.sheetTitle}
      subtitle={`${LANGUAGE_MAP[language].label}${activeSourceLabel ? ` • ${activeSourceLabel}` : ''}`}
      testId="dictionary-lookup-sheet"
      hideCloseButton
      elevated
      scrollable
      footer={
        <view className="ButtonRow">
          <AppButton
            variant="secondary"
            label={STRINGS.common.actions.close}
            onPress={onClose}
          />
          <AppButton
            variant="primary"
            label={
              loading ? STRINGS.common.actions.searching : STRINGS.common.actions.searchMeaning
            }
            testId="dictionary-search-btn"
            onPress={() => {
              void runLookup(query);
            }}
          />
        </view>
      }
    >
      <view className="DictSheetBody">
        <FormField
          inputKey={`dict-input-${inputKey}`}
          inputClassName="DictQueryInput"
          placeholder={STRINGS.phrasebook.dictionary.inputPlaceholder}
          maxLength={120}
          defaultValue={query}
          onInput={setQuery}
        />

        {tokens.length > 1 && (
          <view className="DictTokenSection">
            <text className="CardLabel">{STRINGS.phrasebook.dictionary.tokenHint}</text>
            <OptionChips
              options={tokens.map((tok) => ({ id: tok, label: tok }))}
              value={query.trim()}
              onChange={(tok) => {
                setQuery(tok);
                setInputKey((k) => k + 1);
                void runLookup(tok);
              }}
            />
          </view>
        )}

        {loading && (
          <view className="DictStateBox">
            <text className="MutedText">{STRINGS.phrasebook.dictionary.loadingText}</text>
          </view>
        )}

        {!loading && error.length > 0 && (
          <view className="DictStateBox">
            <text className="DictErrorText">{error}</text>
          </view>
        )}

        {!loading && results.length > 0 && (
          <view className="DictResultList">
            {results.map((item, idx) => (
              <view key={`${item.term}-${idx}`} className="DictResultCard">
                <view className="RowBetween">
                  <view className="DictResultCard__head">
                    <text className="DictResultCard__term">{item.term}</text>
                    {item.reading && (
                      <text className="DictResultCard__reading">{item.reading}</text>
                    )}
                  </view>
                  {item.tags && item.tags.length > 0 && (
                    <view className="DictTagsRow">
                      {item.tags.map((tag) => (
                        <view key={tag} className="DictTagPill">
                          <text className="DictTagPill__text">{tag}</text>
                        </view>
                      ))}
                    </view>
                  )}
                </view>
                {item.partOfSpeech && (
                  <text className="DictResultCard__pos">{item.partOfSpeech}</text>
                )}
                {item.meanings.map((meaning, mIdx) => (
                  <text key={mIdx} className="DictResultCard__meaning">
                    {`${mIdx + 1}. ${meaning}`}
                  </text>
                ))}
                {item.example && (
                  <text className="DictResultCard__example">{`“${item.example}”`}</text>
                )}
              </view>
            ))}
          </view>
        )}
      </view>
    </BottomSheet>
  );
}
