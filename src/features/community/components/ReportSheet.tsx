import { useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { FormField } from '../../../shared/components/FormField';
import { OptionChips } from '../../../shared/components/OptionChips';
import { STRINGS } from '../../../shared/locales';
import { REPORT_REASONS, type ReportReason } from '../logic/communityFeed';
import type { ModerationTarget } from './ModerationActionSheet';

interface ReportSheetProps {
  target: ModerationTarget | null;
  submitting: boolean;
  onSubmit: (target: ModerationTarget, reason: ReportReason, details: string) => void;
  onClose: () => void;
}

export function ReportSheet({ target, submitting, onSubmit, onClose }: ReportSheetProps) {
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');

  if (!target) return null;

  const reasonOptions = REPORT_REASONS.map((r) => ({
    id: r,
    label: STRINGS.community.reportReasons[r],
  }));

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={STRINGS.community.reportSheetTitle}
      subtitle={`${target.displayName} • ${STRINGS.community.reportSheetSubtitle}`}
      hideCloseButton
      testId="community-report-sheet"
      footer={
        <view className="ButtonRow">
          <AppButton
            variant="secondary"
            flex
            label={STRINGS.common.actions.cancel}
            onPress={onClose}
          />
          <AppButton
            variant="danger"
            flex
            disabled={submitting}
            testId="community-report-submit-btn"
            label={STRINGS.community.reportSubmitBtn}
            onPress={() => onSubmit(target, reason, details)}
          />
        </view>
      }
    >
      <view className="CommunityReportForm">
        <text className="CardLabel">{STRINGS.community.reportReasonLabel}</text>
        <OptionChips
          options={reasonOptions}
          value={reason}
          onChange={(val) => setReason(val as ReportReason)}
        />
        <FormField
          label={STRINGS.community.reportDetailsLabel}
          placeholder={STRINGS.community.reportDetailsPlaceholder}
          defaultValue={details}
          maxLength={300}
          onInput={setDetails}
        />
      </view>
    </BottomSheet>
  );
}
