import { useMemo, useState } from '@lynx-js/react';

import { AppButton } from '../../../shared/components/AppButton';
import { AppCard } from '../../../shared/components/AppCard';
import { EmptyStateCard } from '../../../shared/components/EmptyStateCard';
import { FormField } from '../../../shared/components/FormField';
import { FormScreen } from '../../../shared/components/FormScreen';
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

const DURATION_PRESETS = [10, 15, 20, 30, 45, 60] as const;

export function RoutinePlannerCard({ store, todayKey }: RoutinePlannerCardProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [durationText, setDurationText] = useState('15');
  const [slot, setSlot] = useState<RoutineSlot>('morning');
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [formKey, setFormKey] = useState(0);
  const [formError, setFormError] = useState('');

  const deleteIconColor = store.settings.theme === 'light' ? '#dc2626' : '#f87171';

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
    setFormError('');
    setFormKey((k) => k + 1);
    setSheetOpen(true);
  };

  const handleSave = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError(STRINGS.dashboard.routine.errorNameRequired);
      return;
    }
    const minutes = Math.round(Number(durationText.replace(',', '.')));
    if (!Number.isFinite(minutes) || minutes < 5 || minutes > 240) {
      setFormError(STRINGS.dashboard.routine.errorDurationInvalid);
      return;
    }
    store.addDailyRoutine({
      title: trimmed,
      slot,
      durationMinutes: minutes,
      language: scope === 'all' ? 'all' : store.selectedLanguage,
      category: store.selectedCategory,
      media: store.selectedMedia,
    });
    setFormError('');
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
                  data-testid={`routine-check-${item.id}`}
                  bindtap={() => store.toggleDailyRoutineCompleted(todayKey, item.id)}
                >
                  {done && <text className="RoutineCheck__mark">✓</text>}
                </view>

                <view
                  className="RoutineRow__info"
                  bindtap={() => store.toggleDailyRoutineCompleted(todayKey, item.id)}
                >
                  <text
                    className={
                      done ? 'RoutineRow__title RoutineRow__title--done' : 'RoutineRow__title'
                    }
                  >
                    {item.title}
                  </text>
                  <view className="RoutineRow__metaRow">
                    <text className="MutedText">{`${slotLabel} • ${item.durationMinutes}m`}</text>
                  </view>
                </view>

                <view className="RoutineRow__actions">
                  <view
                    className={
                      done
                        ? 'RoutineLogToggle RoutineLogToggle--locked'
                        : 'RoutineLogToggle'
                    }
                    data-testid={`routine-autolog-${item.id}`}
                    catchtap={() => {
                      if (!done) {
                        store.toggleDailyRoutineAutoLog(todayKey, item.id);
                      }
                    }}
                  >
                    <view
                      className={
                        item.autoLog !== false
                          ? 'RoutineLogBox RoutineLogBox--checked'
                          : 'RoutineLogBox'
                      }
                    >
                      {item.autoLog !== false && (
                        <text className="RoutineLogBox__mark">✓</text>
                      )}
                    </view>
                    <text className="RoutineLogToggle__label">
                      {STRINGS.dashboard.routine.logToggleLabel}
                    </text>
                  </view>

                  <IconButton
                    variant="delete"
                    icon="trash"
                    iconSize={14}
                    iconColor={deleteIconColor}
                    stopPropagation
                    testId={`routine-delete-${item.id}`}
                    onPress={() => store.deleteDailyRoutine(item.id)}
                  />
                </view>
              </view>
            );
          })}
        </view>
      )}

      <FormScreen
        visible={sheetOpen}
        title={STRINGS.dashboard.routine.sheetTitle}
        subtitle={STRINGS.dashboard.routine.sheetSubtitle}
        elevated
        scrollable
        onClose={() => setSheetOpen(false)}
        footer={
          <AppButton
            variant="primary"
            testId="routine-save-btn"
            label={STRINGS.dashboard.routine.saveBtn}
            onPress={handleSave}
          />
        }
      >
        <view className="FilterBottomSheet__content">
          <AppCard variant="group" title={STRINGS.dashboard.routine.groupDetails}>
            <FormField
              inputKey={`rtn-title-${formKey}`}
              label={STRINGS.dashboard.routine.nameLabel}
              placeholder={STRINGS.dashboard.routine.namePlaceholder}
              maxLength={60}
              defaultValue={title}
              onInput={(val) => {
                setTitle(val);
                if (formError) setFormError('');
              }}
            />
          </AppCard>

          <AppCard variant="group" title={STRINGS.dashboard.routine.groupSchedule}>
            <view className="ChallengeFormSection">
              <text className="CardLabel">{STRINGS.dashboard.routine.slotLabel}</text>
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
            </view>

            <view className="ChallengeFormSection">
              <FormField
                inputKey={`rtn-dur-${formKey}`}
                label={STRINGS.dashboard.routine.durationLabel}
                type="digit"
                defaultValue={durationText}
                onInput={(val) => {
                  setDurationText(val);
                  if (formError) setFormError('');
                }}
              />
              <OptionChips
                value={DURATION_PRESETS.includes(Number(durationText) as (typeof DURATION_PRESETS)[number]) ? durationText : null}
                onChange={(next) => {
                  setDurationText(next);
                  setFormKey((k) => k + 1);
                  if (formError) setFormError('');
                }}
                options={DURATION_PRESETS.map((m) => ({ id: String(m), label: `${m}m` }))}
              />
            </view>
          </AppCard>

          <AppCard variant="group" title={STRINGS.dashboard.routine.groupScope}>
            <OptionChips
              value={scope}
              onChange={(next) => setScope(next as 'active' | 'all')}
              options={[
                { id: 'active', label: STRINGS.dashboard.routine.scopeCurrent },
                { id: 'all', label: STRINGS.dashboard.routine.scopeAll },
              ]}
            />
          </AppCard>

          {formError ? (
            <view className="RoutineFormError">
              <text className="RoutineFormError__text">{formError}</text>
            </view>
          ) : null}
        </view>
      </FormScreen>
    </view>
  );
}
