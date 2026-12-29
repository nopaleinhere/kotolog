import { useMemo, useState } from '@lynx-js/react';

import {
  AppButton,
  AppCard,
  BottomSheet,
  EmptyStateCard,
  FormField,
  HorizontalIndicator,
  IconButton,
  OptionChips,
} from '../../shared/components';
import { LANGUAGE_MAP } from '../../shared/constants/immersion';
import { formatString, STRINGS } from '../../shared/locales';
import { shiftDateKey } from '../../shared/services/analytics';
import {
  CHALLENGE_PRESETS,
  type ChallengePreset,
  evaluateChallenge,
} from './challenges';
import type { KotoLogStore } from '../../state/useKotoLogStore';
import type {
  ChallengeSprintType,
  ImmersionCategory,
  LanguageCode,
} from '../../shared/types/immersion';

interface ChallengeSprintCardProps {
  store: KotoLogStore;
  todayKey: string;
}

const CATEGORY_OPTIONS: readonly { id: ImmersionCategory | 'all'; label: string }[] = [
  { id: 'all', label: STRINGS.dashboard.challenges.categories.all },
  { id: 'listening_active', label: STRINGS.dashboard.challenges.categories.listening },
  { id: 'reading', label: STRINGS.dashboard.challenges.categories.reading },
  { id: 'shadowing', label: STRINGS.dashboard.challenges.categories.shadowing },
  { id: 'anki', label: STRINGS.dashboard.challenges.categories.anki },
];

export function ChallengeSprintCard({ store, todayKey }: ChallengeSprintCardProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ChallengeSprintType>('active_days');
  const [targetInput, setTargetInput] = useState('30');
  const [durationDaysInput, setDurationDaysInput] = useState('30');
  const [language, setLanguage] = useState<LanguageCode | 'all'>(store.selectedLanguage);
  const [category, setCategory] = useState<ImmersionCategory | 'all'>('all');
  const [formError, setFormError] = useState('');

  const deleteIconColor = store.settings.theme === 'light' ? '#dc2626' : '#f87171';

  const evaluations = useMemo(
    () => store.challenges.map((ch) => evaluateChallenge(ch, store.logs, todayKey)),
    [store.challenges, store.logs, todayKey],
  );

  const openCreateSheet = () => {
    setSelectedPresetId(null);
    setTitle('');
    setType('active_days');
    setTargetInput('30');
    setDurationDaysInput('30');
    setLanguage(store.selectedLanguage);
    setCategory('all');
    setFormError('');
    setFormKey((k) => k + 1);
    setSheetOpen(true);
  };

  const applyPreset = (preset: ChallengePreset) => {
    setSelectedPresetId(preset.id);
    setTitle(preset.title);
    setType(preset.type);
    setTargetInput(String(preset.inputTarget));
    setDurationDaysInput(String(preset.durationDays));
    setCategory(preset.category);
    setFormError('');
    setFormKey((k) => k + 1);
  };

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError(STRINGS.dashboard.challenges.errors.titleRequired);
      return;
    }
    const parsedTarget = Number(targetInput.replace(',', '.'));
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      setFormError(
        type === 'hours'
          ? STRINGS.dashboard.challenges.errors.targetHoursMin
          : STRINGS.dashboard.challenges.errors.targetDaysMin,
      );
      return;
    }
    const parsedDays = Math.round(Number(durationDaysInput.replace(',', '.')));
    if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 365) {
      setFormError(STRINGS.dashboard.challenges.errors.durationRange);
      return;
    }

    const targetValue =
      type === 'hours' ? Math.max(1, Math.round(parsedTarget * 60)) : Math.round(parsedTarget);
    const endDateKey = shiftDateKey(todayKey, parsedDays - 1);

    store.addChallenge({
      title: cleanTitle,
      type,
      targetValue,
      language,
      category,
      startDateKey: todayKey,
      endDateKey,
    });

    setSheetOpen(false);
    setFormError('');
  };

  const activeCount = evaluations.filter((e) => e.status === 'active').length;

  return (
    <AppCard
      className="ChallengeCard"
      testId="challenge-sprint-card"
      title={STRINGS.dashboard.challenges.title}
      subtitle={
        evaluations.length === 0
          ? STRINGS.dashboard.challenges.emptySubtitle
          : formatString(STRINGS.dashboard.challenges.countSubtitle, {
              active: activeCount,
              total: evaluations.length,
            })
      }
      headerRight={
        <AppButton
          variant="add"
          label={STRINGS.common.actions.createPlus}
          testId="open-challenge-sheet-btn"
          onPress={openCreateSheet}
        />
      }
    >
      {evaluations.length === 0 ? (
        <EmptyStateCard description={STRINGS.dashboard.challenges.emptyHint} />
      ) : (
        <view className="ChallengeList">
          {evaluations.slice(0, 4).map((ev) => {
            const langLabel =
              ev.challenge.language === 'all'
                ? STRINGS.common.scope.allLanguagesLower
                : LANGUAGE_MAP[ev.challenge.language].label;
            const catOption = CATEGORY_OPTIONS.find((c) => c.id === ev.challenge.category);
            const catLabel = catOption && catOption.id !== 'all' ? ` • ${catOption.label}` : '';
            const pillClass =
              ev.status === 'completed'
                ? 'PaceStatusPill PaceStatusPill--done'
                : ev.status === 'expired'
                  ? 'ChallengePillExpired'
                  : 'PaceStatusPill PaceStatusPill--track';
            const barColor =
              ev.status === 'completed'
                ? '#34D399'
                : ev.status === 'expired'
                  ? '#64748B'
                  : '#38BDF8';

            return (
              <view key={ev.challenge.id} className="ChallengeItem">
                <view className="ChallengeItem__accent" style={{ backgroundColor: barColor }} />
                <view className="ChallengeItem__content">
                  <view className="ChallengeItem__topRow">
                    <view className="ChallengeItem__info">
                      <text className="ChallengeItem__title">{ev.challenge.title}</text>
                      <text className="MutedText">{`${langLabel}${catLabel}`}</text>
                    </view>
                    <view className="ChallengeItem__actions">
                      <view className={pillClass}>
                        <text
                          className={
                            ev.status === 'expired'
                              ? 'ChallengePillExpired__text'
                              : 'PaceStatusPill__text'
                          }
                        >
                          {ev.badgeLabel}
                        </text>
                      </view>
                      <IconButton
                        variant="compact"
                        icon="trash"
                        iconSize={14}
                        iconColor={deleteIconColor}
                        testId={`delete-challenge-${ev.challenge.id}`}
                        onPress={() => store.deleteChallenge(ev.challenge.id)}
                      />
                    </view>
                  </view>

                  <HorizontalIndicator percentage={ev.percent} color={barColor} />

                  <view className="RowBetween">
                    <text className="MutedText">
                      {`${ev.formattedCurrent} / ${ev.formattedTarget}`}
                    </text>
                    <text
                      className={
                        ev.status === 'completed'
                          ? 'CardInfoMeta CardInfoMeta--done'
                          : 'CardInfoMeta'
                      }
                    >
                      {`${ev.percent}%`}
                    </text>
                  </view>
                </view>
              </view>
            );
          })}
        </view>
      )}

      <BottomSheet
        visible={sheetOpen}
        title={STRINGS.dashboard.challenges.sheetTitle}
        subtitle={STRINGS.dashboard.challenges.sheetSubtitle}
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
              label={STRINGS.dashboard.challenges.submitBtn}
              testId="save-challenge-btn"
              onPress={handleSave}
            />
          </view>
        }
      >
        <view className="FilterBottomSheet__content">
          <AppCard variant="group" title={STRINGS.dashboard.challenges.groupPresets}>
            <OptionChips
              options={CHALLENGE_PRESETS.map((p) => ({ id: p.id, label: p.label }))}
              value={selectedPresetId}
              onChange={(presetId) => {
                const found = CHALLENGE_PRESETS.find((p) => p.id === presetId);
                if (found) applyPreset(found);
              }}
            />
          </AppCard>

          <AppCard variant="group" title={STRINGS.dashboard.challenges.groupDetails}>
            <FormField
              label={STRINGS.dashboard.challenges.fieldTitle}
              inputKey={`chl-title-${formKey}`}
              placeholder={STRINGS.dashboard.challenges.fieldTitlePlaceholder}
              maxLength={60}
              defaultValue={title}
              onInput={(val) => {
                setTitle(val);
                setSelectedPresetId(null);
              }}
            />

            <view className="ChallengeFormSection">
              <text className="CardLabel">{STRINGS.dashboard.challenges.fieldType}</text>
              <view className="FormStatusRow">
                <view
                  className={
                    type === 'active_days'
                      ? 'FormStatusPill FormStatusPill--sky'
                      : 'FormStatusPill'
                  }
                  bindtap={() => setType('active_days')}
                >
                  <text className="FormStatusPill__text">
                    {STRINGS.dashboard.challenges.typeActiveDays}
                  </text>
                </view>
                <view
                  className={
                    type === 'hours'
                      ? 'FormStatusPill FormStatusPill--emerald'
                      : 'FormStatusPill'
                  }
                  bindtap={() => setType('hours')}
                >
                  <text className="FormStatusPill__text">
                    {STRINGS.dashboard.challenges.typeTotalHours}
                  </text>
                </view>
              </view>
            </view>

            <view className="ChallengeTwoCol">
              <view className="ChallengeTwoCol__item">
                <FormField
                  label={
                    type === 'hours'
                      ? STRINGS.dashboard.challenges.fieldTargetHours
                      : STRINGS.dashboard.challenges.fieldTargetDays
                  }
                  inputKey={`chl-target-${formKey}-${type}`}
                  type="digit"
                  placeholder={type === 'hours' ? '50' : '30'}
                  defaultValue={targetInput}
                  onInput={setTargetInput}
                />
              </view>
              <view className="ChallengeTwoCol__item">
                <FormField
                  label={STRINGS.dashboard.challenges.fieldDurationDays}
                  inputKey={`chl-days-${formKey}`}
                  type="digit"
                  placeholder="30"
                  defaultValue={durationDaysInput}
                  onInput={setDurationDaysInput}
                />
              </view>
            </view>
          </AppCard>

          <AppCard variant="group" title={STRINGS.dashboard.challenges.groupScope}>
            <view className="ChallengeFormSection">
              <text className="CardLabel">{STRINGS.dashboard.challenges.fieldLanguage}</text>
              <view className="FormStatusRow">
                <view
                  className={
                    language === store.selectedLanguage
                      ? 'FormStatusPill FormStatusPill--sky'
                      : 'FormStatusPill'
                  }
                  bindtap={() => setLanguage(store.selectedLanguage)}
                >
                  <text className="FormStatusPill__text">
                    {LANGUAGE_MAP[store.selectedLanguage].label}
                  </text>
                </view>
                <view
                  className={
                    language === 'all'
                      ? 'FormStatusPill FormStatusPill--slate'
                      : 'FormStatusPill'
                  }
                  bindtap={() => setLanguage('all')}
                >
                  <text className="FormStatusPill__text">
                    {STRINGS.common.scope.allLanguages}
                  </text>
                </view>
              </view>
            </view>

            <view className="ChallengeFormSection">
              <text className="CardLabel">{STRINGS.dashboard.challenges.fieldCategory}</text>
              <OptionChips
                options={CATEGORY_OPTIONS}
                value={category}
                onChange={(id) => setCategory(id)}
              />
            </view>
          </AppCard>

          {formError.length > 0 && <text className="FormErrorText">{formError}</text>}
        </view>
      </BottomSheet>
    </AppCard>
  );
}
