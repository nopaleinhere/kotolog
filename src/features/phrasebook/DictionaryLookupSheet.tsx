import { useEffect, useMemo, useState } from '@lynx-js/react';

import { BottomSheet } from '../../shared/components/BottomSheet';
import { LANGUAGE_MAP } from '../../shared/constants/immersion';
import { fetchDictionaryLookupNative } from '../../shared/hooks/useAndroidBackHandler';
import {
  buildDictionaryLookupUrl,
  type DictionaryDefinitionItem,
  extractLookupTokens,
  parseDictionaryResponse,
} from './dictionaryLookup';
import type { LanguageCode } from '../../shared/types/immersion';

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
      setError('Masukkan kata atau frasa yang ingin dicari.');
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
      setError('Lookup kamus online tersedia di aplikasi Android.');
      return;
    }
    if (response.status === 404) {
      setError(`Tidak ditemukan hasil untuk "${clean}". Coba pilih kata yang lebih pendek.`);
      return;
    }
    if (response.status < 200 || response.status >= 300) {
      setError('Gagal terhubung ke server kamus. Periksa koneksi internetmu.');
      return;
    }

    const parsed = parseDictionaryResponse(source, response.body, language, clean);
    if (parsed.length === 0) {
      setError(`Belum ada definisi cocok untuk "${clean}".`);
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
      title="Kamus Cepat"
      subtitle={`${LANGUAGE_MAP[language].label}${activeSourceLabel ? ` • ${activeSourceLabel}` : ''}`}
      testId="dictionary-lookup-sheet"
      hideCloseButton
      elevated
      scrollable
      footer={
        <view className="ButtonRow">
          <view className="SecondaryButton" bindtap={onClose}>
            <text className="SecondaryButton__text">Tutup</text>
          </view>
          <view
            data-testid="dictionary-search-btn"
            className="PrimaryButton"
            bindtap={() => {
              void runLookup(query);
            }}
          >
            <text className="PrimaryButton__text">{loading ? 'Mencari...' : 'Cari Arti'}</text>
          </view>
        </view>
      }
    >
      <view className="DictSheetBody">
        <input
          key={`dict-input-${inputKey}`}
          className="TextInput DictQueryInput"
          placeholder="Ketik kata atau kanjinya..."
          maxlength={120}
          default-value={query}
          bindinput={(e: { detail: { value: string } }) => setQuery(e.detail.value)}
        />

        {tokens.length > 1 && (
          <view className="DictTokenSection">
            <text className="CardLabel">Pilih kata dari kalimat:</text>
            <view className="ChipGrid">
              {tokens.map((tok) => (
                <view
                  key={tok}
                  className={query.trim() === tok ? 'Chip Chip--active' : 'Chip'}
                  bindtap={() => {
                    setQuery(tok);
                    setInputKey((k) => k + 1);
                    void runLookup(tok);
                  }}
                >
                  <text
                    className={
                      query.trim() === tok ? 'Chip__text Chip__text--active' : 'Chip__text'
                    }
                  >
                    {tok}
                  </text>
                </view>
              ))}
            </view>
          </view>
        )}

        {loading && (
          <view className="DictStateBox">
            <text className="MutedText">Mengambil definisi dari kamus...</text>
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
