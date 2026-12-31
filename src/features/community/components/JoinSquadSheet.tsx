import { useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { FormField } from '../../../shared/components/FormField';
import { STRINGS } from '../../../shared/locales';
import { isValidInviteCode, normalizeInviteCode } from '../logic/communitySquad';

interface JoinSquadSheetProps {
  visible: boolean;
  submitting: boolean;
  onSubmit: (inviteCode: string) => void;
  onClose: () => void;
}

export function JoinSquadSheet({
  visible,
  submitting,
  onSubmit,
  onClose,
}: JoinSquadSheetProps) {
  const [code, setCode] = useState('');
  const [touched, setTouched] = useState(false);

  if (!visible) return null;

  const normalized = normalizeInviteCode(code);
  const valid = isValidInviteCode(normalized);

  const handleJoin = () => {
    setTouched(true);
    if (!valid) return;
    onSubmit(normalized);
  };

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={STRINGS.community.squadJoinSheetTitle}
      subtitle={STRINGS.community.squadJoinSheetSubtitle}
      hideCloseButton
      testId="community-join-squad-sheet"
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
            disabled={submitting || !valid}
            testId="community-join-squad-submit"
            label={STRINGS.community.squadJoinSubmitBtn}
            onPress={handleJoin}
          />
        </>
      }
    >
      <view className="CommunitySquadForm">
        <FormField
          label={STRINGS.community.squadCodeLabel}
          placeholder={STRINGS.community.squadCodePlaceholder}
          defaultValue={code}
          onInput={(v) => {
            setCode(normalizeInviteCode(v));
            setTouched(true);
          }}
          error={touched && !valid ? STRINGS.community.squadCodeInvalid : undefined}
          clearable
          testId="community-squad-code-input"
        />
      </view>
    </BottomSheet>
  );
}
