import { useEffect, useState } from '@lynx-js/react';

import { STRINGS } from '../locales';
import { parseSharedContent } from '../services/shareCapture';
import type { SharedContentPayload } from '../hooks/useLearningToolsBridge';
import type { MediaType } from '../types/immersion';
import { AppButton } from './AppButton';
import { BottomSheet } from './BottomSheet';
import { FormField } from './FormField';
import { SegmentedControl } from './SegmentedControl';

export interface ShareCaptureSheetProps {
  payload: SharedContentPayload | null;
  onClose: () => void;
  onSavePhrase: (entry: { sentence: string; meaning: string; media: MediaType; sourceTitle?: string }) => void;
  onStartTimer: (entry: { title: string; media: MediaType }) => void;
}

export function ShareCaptureSheet({
  payload,
  onClose,
  onSavePhrase,
  onStartTimer,
}: ShareCaptureSheetProps) {
  const parsed = payload ? parseSharedContent(payload) : null;
  const [mode, setMode] = useState<'phrasebook' | 'timer'>('phrasebook');
  const [textValue, setTextValue] = useState('');
  const [meaningValue, setMeaningValue] = useState('');
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (!parsed) return;
    setMode(parsed.recommendedMode);
    setTextValue(parsed.recommendedMode === 'timer' ? parsed.suggestedTitle : parsed.suggestedSentence);
    setMeaningValue('');
    setFormKey((k) => k + 1);
  }, [payload?.text, payload?.subject]);

  if (!payload || !parsed) return null;

  const handleModeChange = (nextMode: 'phrasebook' | 'timer') => {
    setMode(nextMode);
    if (nextMode === 'timer' && parsed.suggestedTitle) {
      setTextValue(parsed.suggestedTitle);
    } else if (nextMode === 'phrasebook' && parsed.suggestedSentence) {
      setTextValue(parsed.suggestedSentence);
    }
    setFormKey((k) => k + 1);
  };

  const handleSubmit = () => {
    const trimmed = textValue.trim();
    if (!trimmed) return;
    if (mode === 'phrasebook') {
      onSavePhrase({
        sentence: trimmed,
        meaning: meaningValue.trim(),
        media: parsed.suggestedMedia,
        sourceTitle: parsed.url ?? undefined,
      });
    } else {
      onStartTimer({
        title: trimmed,
        media: parsed.suggestedMedia,
      });
    }
    onClose();
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={STRINGS.navigation.shareCapture.title}
      subtitle={STRINGS.navigation.shareCapture.subtitle}
      testId="share-capture-sheet"
      hideCloseButton
      elevated
      scrollable
      footer={
        <>
          <AppButton
            variant="secondary"
            label={STRINGS.common.actions.cancel}
            onPress={onClose}
          />
          <AppButton
            variant="primary"
            testId="share-capture-submit"
            disabled={textValue.trim().length === 0}
            label={
              mode === 'phrasebook'
                ? STRINGS.navigation.shareCapture.savePhraseBtn
                : STRINGS.navigation.shareCapture.startTimerBtn
            }
            onPress={handleSubmit}
          />
        </>
      }
    >
      <SegmentedControl
        value={mode}
        onChange={handleModeChange}
        variant="status"
        options={[
          { id: 'phrasebook', label: STRINGS.navigation.shareCapture.tabPhrasebook },
          { id: 'timer', label: STRINGS.navigation.shareCapture.tabTimer },
        ]}
      />

      <FormField
        label={
          mode === 'phrasebook'
            ? STRINGS.navigation.shareCapture.fieldSentence
            : STRINGS.navigation.shareCapture.fieldTitle
        }
        inputKey={`share-main-${mode}-${formKey}`}
        defaultValue={textValue}
        placeholder={STRINGS.navigation.shareCapture.placeholderMain}
        maxLength={mode === 'phrasebook' ? 220 : 80}
        onInput={setTextValue}
      />

      {mode === 'phrasebook' && (
        <FormField
          label={STRINGS.navigation.shareCapture.fieldMeaning}
          inputKey={`share-meaning-${formKey}`}
          defaultValue={meaningValue}
          placeholder={STRINGS.navigation.shareCapture.placeholderMeaning}
          maxLength={220}
          onInput={setMeaningValue}
        />
      )}
    </BottomSheet>
  );
}
