import { useMemo, useState } from '@lynx-js/react';

import {
  AppButton,
  AppCard,
  BottomSheet,
  EmptyStateCard,
  FormField,
  IconButton,
  SegmentedControl,
} from '../../../shared/components';
import { LANGUAGE_MAP } from '../../../shared/constants/immersion';
import { formatString, STRINGS } from '../../../shared/locales';
import {
  buildJourneyTimeline,
  formatWeekLabel,
  getIsoWeekKey,
} from '../logic/reflectionTimeline';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { WeeklyReflectionEntry } from '../../../shared/types/immersion';

interface ReflectionTimelineCardProps {
  store: KotoLogStore;
  todayKey: string;
  longestStreak: number;
}

export function ReflectionTimelineCard({
  store,
  todayKey,
  longestStreak,
}: ReflectionTimelineCardProps) {
  const [activeTab, setActiveTab] = useState<'reflection' | 'timeline'>('reflection');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [easierNow, setEasierNow] = useState('');
  const [nextWeekGoal, setNextWeekGoal] = useState('');
  const [formError, setFormError] = useState('');

  const editIconColor = store.settings.theme === 'light' ? '#475569' : '#cbd5e1';
  const deleteIconColor = store.settings.theme === 'light' ? '#dc2626' : '#f87171';
  const currentWeekKey = getIsoWeekKey(todayKey);

  const timeline = useMemo(
    () =>
      buildJourneyTimeline(
        store.logs,
        store.mediaLibrary,
        longestStreak,
        store.selectedLanguage,
      ),
    [store.logs, store.mediaLibrary, longestStreak, store.selectedLanguage],
  );

  const openCreateSheet = () => {
    setEditingId(undefined);
    setEasierNow('');
    setNextWeekGoal('');
    setFormError('');
    setFormKey((k) => k + 1);
    setSheetOpen(true);
  };

  const openEditSheet = (entry: WeeklyReflectionEntry) => {
    setEditingId(entry.id);
    setEasierNow(entry.easierNow);
    setNextWeekGoal(entry.nextWeekGoal);
    setFormError('');
    setFormKey((k) => k + 1);
    setSheetOpen(true);
  };

  const handleSave = () => {
    if (!easierNow.trim() && !nextWeekGoal.trim()) {
      setFormError(STRINGS.stats.reflection.errorEmpty);
      return;
    }
    store.saveWeeklyReflection({
      id: editingId,
      weekKey: currentWeekKey,
      language: store.selectedLanguage,
      easierNow,
      nextWeekGoal,
    });
    setSheetOpen(false);
    setFormError('');
  };

  return (
    <AppCard
      className="ReflectionCard"
      testId="reflection-timeline-card"
      title={STRINGS.stats.reflection.title}
      subtitle={formatWeekLabel(currentWeekKey)}
      headerRight={
        activeTab === 'reflection' ? (
          <AppButton
            variant="add"
            label={STRINGS.common.actions.writePlus}
            testId="open-reflection-sheet-btn"
            onPress={openCreateSheet}
          />
        ) : undefined
      }
    >
      <SegmentedControl
        value={activeTab}
        onChange={setActiveTab}
        variant="status"
        options={[
          {
            id: 'reflection',
            label: formatString(STRINGS.stats.reflection.tabReflection, {
              count: store.weeklyReflections.length,
            }),
            tone: 'sky',
            testId: 'reflection-tab-btn',
          },
          {
            id: 'timeline',
            label: formatString(STRINGS.stats.reflection.tabTimeline, {
              count: timeline.length,
            }),
            tone: 'emerald',
            testId: 'timeline-tab-btn',
          },
        ]}
      />

      {activeTab === 'reflection' ? (
        store.weeklyReflections.length === 0 ? (
          <EmptyStateCard description={STRINGS.stats.reflection.emptyReflection} />
        ) : (
          <view className="ReflectionList">
            {store.weeklyReflections.slice(0, 6).map((entry) => (
              <view key={entry.id} className="ReflectionItem">
                <view className="RowBetween">
                  <text className="ReflectionItem__week">
                    {`${formatWeekLabel(entry.weekKey)} • ${LANGUAGE_MAP[entry.language].label}`}
                  </text>
                  <view className="ChallengeItem__actions">
                    <IconButton
                      variant="compact"
                      icon="edit"
                      iconSize={14}
                      iconColor={editIconColor}
                      onPress={() => openEditSheet(entry)}
                    />
                    <IconButton
                      variant="compact"
                      icon="trash"
                      iconSize={14}
                      iconColor={deleteIconColor}
                      onPress={() => store.deleteWeeklyReflection(entry.id)}
                    />
                  </view>
                </view>
                {entry.easierNow.length > 0 && (
                  <view className="ReflectionField">
                    <text className="ReflectionField__label">
                      {STRINGS.stats.reflection.labelEasierNow}
                    </text>
                    <text className="ReflectionField__text">{entry.easierNow}</text>
                  </view>
                )}
                {entry.nextWeekGoal.length > 0 && (
                  <view className="ReflectionField">
                    <text className="ReflectionField__label">
                      {STRINGS.stats.reflection.labelNextGoal}
                    </text>
                    <text className="ReflectionField__text">{entry.nextWeekGoal}</text>
                  </view>
                )}
              </view>
            ))}
          </view>
        )
      ) : timeline.length === 0 ? (
        <EmptyStateCard description={STRINGS.stats.reflection.emptyTimeline} />
      ) : (
        <view className="TimelineList">
          {timeline.map((item, idx) => {
            const isLast = idx === timeline.length - 1;
            return (
              <view
                key={item.id}
                className={isLast ? 'TimelineItem TimelineItem--last' : 'TimelineItem'}
              >
                <view className="TimelineItem__rail">
                  <view
                    className="TimelineItem__dotRing"
                    style={{
                      backgroundColor: `${item.accentColor}22`,
                      borderColor: `${item.accentColor}55`,
                    }}
                  >
                    <view
                      className="TimelineItem__dot"
                      style={{ backgroundColor: item.accentColor }}
                    />
                  </view>
                  {!isLast && <view className="TimelineItem__line" />}
                </view>
                <view className="TimelineItem__body">
                  <view className="TimelineItem__header">
                    <text className="TimelineItem__title">{item.title}</text>
                    <text className="TimelineItem__date">{item.dateKey}</text>
                  </view>
                  <text className="TimelineItem__desc">{item.description}</text>
                </view>
              </view>
            );
          })}
        </view>
      )}

      <BottomSheet
        visible={sheetOpen}
        title={
          editingId
            ? STRINGS.stats.reflection.sheetTitleEdit
            : STRINGS.stats.reflection.sheetTitleCreate
        }
        subtitle={`${formatWeekLabel(currentWeekKey)} • ${LANGUAGE_MAP[store.selectedLanguage].label}`}
        hideCloseButton
        elevated
        scrollable
        onClose={() => setSheetOpen(false)}
        footer={
          <view className="ButtonRow">
            <AppButton
              variant="secondary"
              label={STRINGS.common.actions.cancel}
              onPress={() => setSheetOpen(false)}
            />
            <AppButton
              variant="primary"
              label={STRINGS.common.actions.save}
              testId="save-reflection-btn"
              onPress={handleSave}
            />
          </view>
        }
      >
        <view className="FilterBottomSheet__content ReflectionFormFields">
          <FormField
            label={STRINGS.stats.reflection.fieldEasierNow}
            inputKey={`ref-easy-${formKey}`}
            placeholder={STRINGS.stats.reflection.placeholderEasierNow}
            maxLength={200}
            defaultValue={easierNow}
            onInput={setEasierNow}
          />
          <FormField
            label={STRINGS.stats.reflection.fieldNextGoal}
            inputKey={`ref-next-${formKey}`}
            placeholder={STRINGS.stats.reflection.placeholderNextGoal}
            maxLength={200}
            defaultValue={nextWeekGoal}
            onInput={setNextWeekGoal}
          />
          {formError.length > 0 && <text className="FormErrorText">{formError}</text>}
        </view>
      </BottomSheet>
    </AppCard>
  );
}
