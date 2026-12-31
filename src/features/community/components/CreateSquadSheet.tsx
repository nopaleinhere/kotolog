import { useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { FormField } from '../../../shared/components/FormField';
import { OptionChips } from '../../../shared/components/OptionChips';
import { LANGUAGES } from '../../../shared/constants/immersion';
import { formatString, STRINGS } from '../../../shared/locales';
import {
  buildCreateSquadPayload,
  SQUAD_CHALLENGE_DAYS_OPTIONS,
  SQUAD_DAILY_TARGET_OPTIONS,
  type SquadLanguageFilter,
} from '../logic/communitySquad';

interface CreateSquadSheetProps {
  visible: boolean;
  defaultLanguage: SquadLanguageFilter;
  submitting: boolean;
  onSubmit: (payloadJson: string) => void;
  onClose: () => void;
}

export function CreateSquadSheet({
  visible,
  defaultLanguage,
  submitting,
  onSubmit,
  onClose,
}: CreateSquadSheetProps) {
  const [name, setName] = useState('');
  const [language, setLanguage] = useState<SquadLanguageFilter>(defaultLanguage);
  const [dailyTarget, setDailyTarget] = useState<number>(20);
  const [challengeDays, setChallengeDays] = useState<number>(30);

  if (!visible) return null;

  const langOptions = [
    { id: 'all', label: STRINGS.common.scope.allLanguages },
    ...LANGUAGES.map((l) => ({ id: l.id, label: l.label })),
  ];

  const dailyOptions = SQUAD_DAILY_TARGET_OPTIONS.map((m) => ({
    id: String(m),
    label: formatString(STRINGS.community.squadMinPerDayUnit, { minutes: m }),
  }));

  const dayOptions = SQUAD_CHALLENGE_DAYS_OPTIONS.map((d) => ({
    id: String(d),
    label: formatString(STRINGS.community.squadDaysUnit, { days: d }),
  }));

  const handleCreate = () => {
    const payload = buildCreateSquadPayload({
      name,
      language,
      dailyTargetMinutes: dailyTarget,
      challengeDays,
    });
    onSubmit(JSON.stringify(payload));
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={STRINGS.community.squadCreateSheetTitle}
      subtitle={STRINGS.community.squadCreateSheetSubtitle}
      hideCloseButton
      scrollable
      testId="community-create-squad-sheet"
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
            disabled={submitting || name.trim().length === 0}
            testId="community-create-squad-submit"
            label={STRINGS.community.squadCreateSubmitBtn}
            onPress={handleCreate}
          />
        </>
      }
    >
      <view className="CommunitySquadForm">
        <FormField
          label={STRINGS.community.squadNameLabel}
          placeholder={STRINGS.community.squadNamePlaceholder}
          defaultValue={name}
          onInput={setName}
          clearable
          testId="community-squad-name-input"
        />

        <view className="CommunitySquadFieldGroup">
          <text className="MutedText">{STRINGS.community.squadLangLabel}</text>
          <OptionChips
            options={langOptions}
            value={language}
            onChange={(v) => setLanguage(v as SquadLanguageFilter)}
          />
        </view>

        <view className="CommunitySquadFieldGroup">
          <text className="MutedText">{STRINGS.community.squadDailyTargetLabel}</text>
          <OptionChips
            options={dailyOptions}
            value={String(dailyTarget)}
            onChange={(v) => setDailyTarget(Number(v) || 20)}
          />
        </view>

        <view className="CommunitySquadFieldGroup">
          <text className="MutedText">{STRINGS.community.squadDurationLabel}</text>
          <OptionChips
            options={dayOptions}
            value={String(challengeDays)}
            onChange={(v) => setChallengeDays(Number(v) || 30)}
          />
        </view>

        <view className="CommunitySquadPreview">
          <text className="CommunitySquadPreview__text">
            {formatString(STRINGS.community.squadChallengeTitle, {
              days: challengeDays,
              minutes: dailyTarget,
            })}
          </text>
        </view>
      </view>
    </BottomSheet>
  );
}
