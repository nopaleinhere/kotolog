import { useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import {
  pickSystemBackupFile,
  useBackupEventsListener,
} from '../../../shared/hooks/useAndroidBackHandler';
import { formatString, STRINGS } from '../../../shared/locales';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import { parseHistoryCsv, type CsvImportResult } from '../logic/csvAndSubtitleImport';

interface CsvImportSheetProps {
  visible: boolean;
  store: KotoLogStore;
  onImported: (added: number, skipped: number) => void;
  onClose: () => void;
}

export function CsvImportSheet({
  visible,
  store,
  onImported,
  onClose,
}: CsvImportSheetProps) {
  const [rawCsv, setRawCsv] = useState('');
  const [inputKey, setInputKey] = useState(0);
  const [preview, setPreview] = useState<CsvImportResult | null>(null);

  const runParse = (content: string) => {
    const res = parseHistoryCsv(content, {
      defaultLanguage: store.selectedLanguage,
      defaultCategory: store.selectedCategory,
      defaultMedia: store.selectedMedia,
      endOfDayHour: store.settings.endOfDayHour,
    });
    setPreview(res);
  };

  useBackupEventsListener({
    onExportResult: () => {},
    onFilePicked: (ok, _fileName, contentOrError) => {
      if (!visible || !ok || !contentOrError) return;
      setRawCsv(contentOrError);
      setInputKey((k) => k + 1);
      runParse(contentOrError);
    },
  });

  const handleImport = () => {
    if (!preview || preview.logs.length === 0) return;
    const current = store.getPersistedStateSnapshot();
    const res = store.importBackupState(
      {
        ...current,
        logs: preview.logs,
      },
      'merge',
    );
    setRawCsv('');
    setPreview(null);
    onImported(res.addedLogs, res.skippedDuplicates);
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      title={STRINGS.profile.csvImport.sheetTitle}
      subtitle={STRINGS.profile.csvImport.sheetSubtitle}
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
            disabled={!preview || preview.logs.length === 0}
            label={formatString(STRINGS.profile.csvImport.importBtn, {
              count: preview?.logs.length ?? 0,
            })}
            onPress={handleImport}
          />
        </view>
      }
    >
      <view className="SubtitleImportBody">
        <AppButton
          variant="secondary"
          label={STRINGS.profile.csvImport.pickFileBtn}
          onPress={() => pickSystemBackupFile()}
        />

        <view className="SpacerSm" />
        <text className="CardLabel">{STRINGS.profile.csvImport.pasteLabel}</text>
        <textarea
          key={`csv-raw-${inputKey}`}
          className="InlineNoteArea"
          default-value={rawCsv}
          placeholder={STRINGS.profile.csvImport.pastePlaceholder}
          maxlines={5}
          bindinput={(e) => setRawCsv(e.detail.value)}
        />

        <view className="SpacerSm" />
        <AppButton
          variant="primary"
          size="sm"
          label={STRINGS.profile.csvImport.parseBtn}
          onPress={() => runParse(rawCsv)}
        />

        <view className="SpacerMd" />
        {!preview || preview.logs.length === 0 ? (
          <text className="MutedText">{STRINGS.profile.csvImport.emptyHint}</text>
        ) : (
          <view className="SubtitleLineList">
            <text className="CardInfoMeta">
              {formatString(STRINGS.profile.csvImport.previewSummary, {
                count: preview.logs.length,
                skipped: preview.skippedRows,
              })}
            </text>
            {preview.logs.slice(0, 8).map((log) => (
              <view key={log.id} className="SubtitleLineRow">
                <text className="SubtitleLineRow__text">
                  {`${log.dateKey} • ${log.durationMinutes}m • ${log.title ?? log.media}`}
                </text>
              </view>
            ))}
          </view>
        )}
      </view>
    </BottomSheet>
  );
}
