import { useMemo, useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { BottomSheet } from '../../../shared/components/BottomSheet';
import { EmptyStateCard } from '../../../shared/components/EmptyStateCard';
import { FormField } from '../../../shared/components/FormField';
import { IconButton } from '../../../shared/components/IconButton';
import { OptionChips } from '../../../shared/components/OptionChips';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { formatString, STRINGS } from '../../../shared/locales';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { RoutineSlot } from '../../../shared/types/immersion';
import {
  getRoutineCompletionSummary,
  getRoutinesForLanguage,
} from '../logic/routinePlanner';

interface RoutinePlannerCardProps {
  store: KotoLogStore;
  todayKey: string;
}

export function RoutinePlannerCard({ store, todayKey }: RoutinePlannerCardProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [durationText, setDurationText] = useState('15');
  const [slot, setSlot] = useState<RoutineSlot>('morning');
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [formKey, setFormKey] = useState(0);

  const routines = useMemo(
    () => getRoutinesForLanguage(store.dailyRoutines, store.selectedLanguage),
    [store.dailyRoutines, store.selectedLanguage],
  );

  const summary = useMemo(
    () => getRoutineCompletionSummary(routines, store.completedRoutinesByDate, todayKey),
    [routines, store.completedRoutinesByDate, todayKey],
  );

  const openAddSheet = () => {
    setTitle('');
    setDurationText('15');
    setSlot('morning');
    setScope('active');
    setFormKey((k) => k + 1);
    setSheetOpen(true);
  };

  const handleSave = () => {
    const trimmed = title.trim();
    const minutes = parseInt(durationText, 10);
    if (!trimmed || Number.isNaN(minutes) || minutes <= 0) return;
    store.addDailyRoutine({
      title: trimmed,
      slot,
      durationMinutes: minutes,
      language: scope === 'all' ? 'all' : store.selectedLanguage,
      category: store.selectedCategory,
      media: store.selectedMedia,
    });
    setSheetOpen(false);
  };

  return (
    <view className="Card" data-testid="routine-planner-card">
      <view className="RowBetween">
        <view>
          <text className="SectionTitle">{STRINGS.dashboard.routine.title}</text>
          {summary.totalCount > 0 && (
            <text className="MutedText">
              {formatString(STRINGS.dashboard.routine.progress, {
                done: summary.completedCount,
                total: summary.totalCount,
              })}
            </text>
          )}
        </view>
        <AppButton
          variant="add"
          size="sm"
          testId="routine-add-btn"
          label={`+ ${STRINGS.dashboard.routine.addBtn}`}
          onPress={openAddSheet}
        />
      </view>

      {summary.totalCount > 0 && (
        <>
          <view className="SpacerSm" />
          <ProgressBar
            percentage={summary.percentage}
            color={summary.percentage >= 100 ? '#34D399' : '#38BDF8'}
          />
        </>
      )}

      <view className="SpacerMd" />

      {routines.length === 0 ? (
        <EmptyStateCard
          variant="dashed"
          title={STRINGS.dashboard.routine.emptyTitle}
          description={STRINGS.dashboard.routine.emptyDesc}
        />
      ) : (
        <view className="RoutineList">
          {routines.map((item) => {
            const done = summary.completedIds.has(item.id);
            const slotLabel = STRINGS.dashboard.routine.slots[item.slot];
            return (
              <view
                key={item.id}
                className={done ? 'RoutineRow RoutineRow--done' : 'RoutineRow'}
              >
                <view
                  className={done ? 'RoutineCheck RoutineCheck--done' : 'RoutineCheck'}
                  bindtap={() => store.toggleDailyRoutineCompleted(todayKey, item.id)}
                >
                  {done && <text className="RoutineCheck__mark">✓</text>}
                </view>

                <view
                  className="RoutineRow__info"
                  bindtap={() => store.toggleDailyRoutineCompleted(todayKey, item.id)}
                >
                  <text className={done ? 'RoutineRow__title RoutineRow__title--done' : 'RoutineRow__title'}>
                    {item.title}
                  </text>
                  <text className="MutedText">{`${slotLabel} • ${item.durationMinutes}m`}</text>
                </view>

                <view className="RoutineRow__actions">
                  {!done && (
                    <AppButton
                      variant="secondary"
                      size="sm"
                      label={STRINGS.dashboard.routine.logBtn}
                      onPress={() => store.completeRoutineAndLog(todayKey, item)}
                    />
                  )}
                  <IconButton
                    variant="delete"
                    icon="trash"
                    iconSize={14}
                    stopPropagation
                    onPress={() => store.deleteDailyRoutine(item.id)}
                  />
                </view>
              </view>
            );
          })}
        </view>
      )}

      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={STRINGS.dashboard.routine.sheetTitle}
        subtitle={STRINGS.dashboard.routine.sheetSubtitle}
        hideCloseButton
        scrollable
        footer={
          <>
            <AppButton
              variant="secondary"
              flex
              label={STRINGS.dashboard.routine.cancelBtn}
              onPress={() => setSheetOpen(false)}
            />
            <AppButton
              variant="primary"
              flex
              testId="routine-save-btn"
              disabled={!title.trim()}
              label={STRINGS.dashboard.routine.saveBtn}
              onPress={handleSave}
            />
          </>
        }
      >
        <FormField
          inputKey={`rtn-title-${formKey}`}
          label={STRINGS.dashboard.routine.nameLabel}
          placeholder={STRINGS.dashboard.routine.namePlaceholder}
          defaultValue={title}
          onInput={setTitle}
        />

        <view className="SpacerMd" />
        <FormField
          inputKey={`rtn-dur-${formKey}`}
          label={STRINGS.dashboard.routine.durationLabel}
          type="digit"
          defaultValue={durationText}
          onInput={setDurationText}
        />

        <view className="SpacerMd" />
        <text className="CardLabel">{STRINGS.dashboard.routine.slotLabel}</text>
        <view className="SpacerXs" />
        <OptionChips
          value={slot}
          onChange={(next) => setSlot(next as RoutineSlot)}
          options={[
            { id: 'morning', label: STRINGS.dashboard.routine.slots.morning },
            { id: 'afternoon', label: STRINGS.dashboard.routine.slots.afternoon },
            { id: 'evening', label: STRINGS.dashboard.routine.slots.evening },
            { id: 'night', label: STRINGS.dashboard.routine.slots.night },
          ]}
        />

        <view className="SpacerMd" />
        <text className="CardLabel">{STRINGS.dashboard.routine.scopeLabel}</text>
        <view className="SpacerXs" />
        <OptionChips
          value={scope}
          onChange={(next) => setScope(next as 'active' | 'all')}
          options={[
            { id: 'active', label: STRINGS.dashboard.routine.scopeCurrent },
            { id: 'all', label: STRINGS.dashboard.routine.scopeAll },
          ]}
        />
      </BottomSheet>
    </view>
  );
}
