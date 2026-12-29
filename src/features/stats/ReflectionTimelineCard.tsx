import { useMemo, useState } from '@lynx-js/react';

import { BottomSheet } from '../../shared/components/BottomSheet';
import { Icon } from '../../shared/components/Icon';
import { LANGUAGE_MAP } from '../../shared/constants/immersion';
import {
  buildJourneyTimeline,
  formatWeekLabel,
  getIsoWeekKey,
} from './reflectionTimeline';
import { formatString, STRINGS } from '../../shared/locales';
import type { KotoLogStore } from '../../state/useKotoLogStore';
import type { WeeklyReflectionEntry } from '../../shared/types/immersion';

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
    <view className="Card ReflectionCard" data-testid="reflection-timeline-card">
      <view className="RowBetween">
        <view className="ReflectionCard__headerText">
          <text className="SectionTitle">{STRINGS.stats.reflection.title}</text>
          <text className="MutedText">{formatWeekLabel(currentWeekKey)}</text>
        </view>
        {activeTab === 'reflection' && (
          <view
            data-testid="open-reflection-sheet-btn"
            className="CatalogAddBtn"
            bindtap={openCreateSheet}
          >
            <text className="CatalogAddBtn__text">{STRINGS.common.actions.writePlus}</text>
          </view>
        )}
      </view>

      <view className="FormStatusRow">
        <view
          data-testid="reflection-tab-btn"
          className={
            activeTab === 'reflection'
              ? 'FormStatusPill FormStatusPill--sky'
              : 'FormStatusPill'
          }
          bindtap={() => setActiveTab('reflection')}
        >
          <text className="FormStatusPill__text">
            {formatString(STRINGS.stats.reflection.tabReflection, {
              count: store.weeklyReflections.length,
            })}
          </text>
        </view>
        <view
          data-testid="timeline-tab-btn"
          className={
            activeTab === 'timeline'
              ? 'FormStatusPill FormStatusPill--emerald'
              : 'FormStatusPill'
          }
          bindtap={() => setActiveTab('timeline')}
        >
          <text className="FormStatusPill__text">
            {formatString(STRINGS.stats.reflection.tabTimeline, { count: timeline.length })}
          </text>
        </view>
      </view>

      {activeTab === 'reflection' ? (
        store.weeklyReflections.length === 0 ? (
          <view className="ChallengeEmpty">
            <text className="MutedText">{STRINGS.stats.reflection.emptyReflection}</text>
          </view>
        ) : (
          <view className="ReflectionList">
            {store.weeklyReflections.slice(0, 6).map((entry) => (
              <view key={entry.id} className="ReflectionItem">
                <view className="RowBetween">
                  <text className="ReflectionItem__week">
                    {`${formatWeekLabel(entry.weekKey)} • ${LANGUAGE_MAP[entry.language].label}`}
                  </text>
                  <view className="ChallengeItem__actions">
                    <view
                      className="CatalogIconBtn ChallengeDeleteBtn"
                      bindtap={() => openEditSheet(entry)}
                    >
                      <Icon name="edit" size={14} color={editIconColor} />
                    </view>
                    <view
                      className="CatalogIconBtn ChallengeDeleteBtn"
                      bindtap={() => store.deleteWeeklyReflection(entry.id)}
                    >
                      <Icon name="trash" size={14} color={deleteIconColor} />
                    </view>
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
        <view className="ChallengeEmpty">
          <text className="MutedText">{STRINGS.stats.reflection.emptyTimeline}</text>
        </view>
      ) : (
        <view className="TimelineList">
          {timeline.map((item) => (
            <view key={item.id} className="TimelineItem">
              <view className="TimelineItem__rail">
                <view
                  className="TimelineItem__dot"
                  style={{ backgroundColor: item.accentColor }}
                />
                <view className="TimelineItem__line" />
              </view>
              <view className="TimelineItem__body">
                <view className="RowBetween">
                  <text className="TimelineItem__title">{item.title}</text>
                  <text className="MutedText">{item.dateKey}</text>
                </view>
                <text className="MutedText">{item.description}</text>
              </view>
            </view>
          ))}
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
            <view className="SecondaryButton" bindtap={() => setSheetOpen(false)}>
              <text className="SecondaryButton__text">{STRINGS.common.actions.cancel}</text>
            </view>
            <view
              data-testid="save-reflection-btn"
              className="PrimaryButton"
              bindtap={handleSave}
            >
              <text className="PrimaryButton__text">{STRINGS.common.actions.save}</text>
            </view>
          </view>
        }
      >
        <view className="FilterBottomSheet__content">
          <view className="FilterSection FilterGroupCard">
            <text className="CardLabel">{STRINGS.stats.reflection.fieldEasierNow}</text>
            <input
              key={`ref-easy-${formKey}`}
              className="TextInput"
              placeholder={STRINGS.stats.reflection.placeholderEasierNow}
              maxlength={200}
              default-value={easierNow}
              bindinput={(e: { detail: { value: string } }) => setEasierNow(e.detail.value)}
            />
          </view>
          <view className="FilterSection FilterGroupCard">
            <text className="CardLabel">{STRINGS.stats.reflection.fieldNextGoal}</text>
            <input
              key={`ref-next-${formKey}`}
              className="TextInput"
              placeholder={STRINGS.stats.reflection.placeholderNextGoal}
              maxlength={200}
              default-value={nextWeekGoal}
              bindinput={(e: { detail: { value: string } }) => setNextWeekGoal(e.detail.value)}
            />
          </view>
          {formError.length > 0 && <text className="FormErrorText">{formError}</text>}
        </view>
      </BottomSheet>
    </view>
  );
}
