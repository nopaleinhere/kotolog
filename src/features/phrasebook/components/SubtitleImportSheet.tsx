import { useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import {
  pickSystemBackupFile,
  useBackupEventsListener,
} from '../../../shared/hooks/useAndroidBackHandler';
import { formatString, STRINGS } from '../../../shared/locales';
import { parseSubtitleLines } from '../../profile/logic/csvAndSubtitleImport';
import type { KotoLogStore } from '../../../state/useKotoLogStore';

interface SubtitleImportSheetProps {
  visible: boolean;
  store: KotoLogStore;
  onImported: (count: number) => void;
  onClose: () => void;
}

export function SubtitleImportSheet({
  visible,
  store,
  onImported,
  onClose,
}: SubtitleImportSheetProps) {
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [lines, setLines] = useState<string[]>([]);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [inputKey, setInputKey] = useState(0);

  useBackupEventsListener({
    onExportResult: () => {},
    onFilePicked: (ok, pickedName, contentOrError) => {
      if (!visible || !ok || !contentOrError) return;
      const effectiveName = pickedName || fileName;
      if (pickedName) setFileName(pickedName);
      setRawText(contentOrError);
      setInputKey((k) => k + 1);
      const extracted = parseSubtitleLines(contentOrError, effectiveName);
      setLines(extracted);
      const initialSel: Record<number, boolean> = {};
      extracted.slice(0, 20).forEach((_, i) => {
        initialSel[i] = true;
      });
      setSelected(initialSel);
    },
  });

  const handleExtract = () => {
    const extracted = parseSubtitleLines(rawText, fileName);
    setLines(extracted);
    const initialSel: Record<number, boolean> = {};
    extracted.slice(0, 20).forEach((_, i) => {
      initialSel[i] = true;
    });
    setSelected(initialSel);
  };

  const toggleLine = (idx: number) => {
    setSelected((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const selectedLines = lines.filter((_, i) => selected[i]);

  const handleSave = () => {
    if (selectedLines.length === 0) return;
    for (const sentence of selectedLines) {
      store.addPhraseEntry({
        sentence,
        meaning: '',
        language: store.selectedLanguage,
        media: 'anime',
        sourceTitle: fileName || 'Subtitle',
      });
    }
    const count = selectedLines.length;
    setRawText('');
    setLines([]);
    setSelected({});
    setFileName('');
    onImported(count);
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      title={STRINGS.phrasebook.subtitleImport.sheetTitle}
      subtitle={STRINGS.phrasebook.subtitleImport.sheetSubtitle}
      hideCloseButton
      elevated
      scrollable
      onClose={onClose}
      footer={
        <view className="ButtonRow">
          <AppButton
            variant="secondary"
            flex
            label={STRINGS.common.actions.close}
            onPress={onClose}
          />
          <AppButton
            variant="primary"
            flex
            disabled={selectedLines.length === 0}
            label={formatString(STRINGS.phrasebook.subtitleImport.saveSelectedBtn, {
              count: selectedLines.length,
            })}
            onPress={handleSave}
          />
        </view>
      }
    >
      <view className="SubtitleImportBody">
        <AppButton
          variant="secondary"
          label={STRINGS.phrasebook.subtitleImport.pickFileBtn}
          onPress={() => {
            setFileName('subtitle.srt');
            pickSystemBackupFile();
          }}
        />

        <view className="SpacerSm" />
        <text className="CardLabel">{STRINGS.phrasebook.subtitleImport.pasteLabel}</text>
        <textarea
          key={`sub-raw-${inputKey}`}
          className="InlineNoteArea"
          default-value={rawText}
          placeholder={STRINGS.phrasebook.subtitleImport.pastePlaceholder}
          maxlines={5}
          bindinput={(e) => setRawText(e.detail.value)}
        />

        <view className="SpacerSm" />
        <AppButton
          variant="primary"
          size="sm"
          label={STRINGS.phrasebook.subtitleImport.extractBtn}
          onPress={handleExtract}
        />

        <view className="SpacerMd" />
        {lines.length === 0 ? (
          <text className="MutedText">{STRINGS.phrasebook.subtitleImport.emptyHint}</text>
        ) : (
          <view className="SubtitleLineList">
            <text className="CardInfoMeta">
              {formatString(STRINGS.phrasebook.subtitleImport.previewCount, {
                selected: selectedLines.length,
                total: lines.length,
              })}
            </text>
            {lines.slice(0, 40).map((line, idx) => {
              const checked = Boolean(selected[idx]);
              return (
                <view
                  key={`${idx}-${line.slice(0, 12)}`}
                  className={checked ? 'SubtitleLineRow SubtitleLineRow--active' : 'SubtitleLineRow'}
                  bindtap={() => toggleLine(idx)}
                >
                  <text className="SubtitleLineRow__check">{checked ? '✓' : '○'}</text>
                  <text className="SubtitleLineRow__text">{line}</text>
                </view>
              );
            })}
          </view>
        )}
      </view>
    </BottomSheet>
  );
}
