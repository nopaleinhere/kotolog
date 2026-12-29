import { useMemo, useState } from '@lynx-js/react';

import { BottomSheet } from '../../shared/components/BottomSheet';
import { EmptyStateCard } from '../../shared/components/EmptyStateCard';
import { Icon } from '../../shared/components/Icon';
import { ProgressBar } from '../../shared/components/ProgressBar';
import { LANGUAGE_MAP } from '../../shared/constants/immersion';
import { shiftDateKey } from '../../shared/services/analytics';
import { formatString, STRINGS } from '../../shared/locales';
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
    <view className="Card ChallengeCard" data-testid="challenge-sprint-card">
      <view className="RowBetween">
        <view className="ChallengeCard__headerText">
          <text className="SectionTitle">{STRINGS.dashboard.challenges.title}</text>
          <text className="MutedText">
            {evaluations.length === 0
              ? STRINGS.dashboard.challenges.emptySubtitle
              : formatString(STRINGS.dashboard.challenges.countSubtitle, {
                  active: activeCount,
                  total: evaluations.length,
                })}
          </text>
        </view>
        <view
          data-testid="open-challenge-sheet-btn"
          className="CatalogAddBtn"
          bindtap={openCreateSheet}
        >
          <text className="CatalogAddBtn__text">{STRINGS.common.actions.createPlus}</text>
        </view>
      </view>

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
                <view
                  className="ChallengeItem__accent"
                  style={{ backgroundColor: barColor }}
                />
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
                      <view
                        data-testid={`delete-challenge-${ev.challenge.id}`}
                        className="CatalogIconBtn ChallengeDeleteBtn"
                        bindtap={() => store.deleteChallenge(ev.challenge.id)}
                      >
                        <Icon name="trash" size={14} color={deleteIconColor} />
                      </view>
                    </view>
                  </view>

                  <ProgressBar percentage={ev.percent} color={barColor} />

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
            <view className="SecondaryButton" bindtap={() => setSheetOpen(false)}>
              <text className="SecondaryButton__text">{STRINGS.common.actions.cancel}</text>
            </view>
            <view
              data-testid="save-challenge-btn"
              className="PrimaryButton"
              bindtap={handleSave}
            >
              <text className="PrimaryButton__text">{STRINGS.dashboard.challenges.submitBtn}</text>
            </view>
          </view>
        }
      >
        <view className="FilterBottomSheet__content">
          <view className="FilterSection FilterGroupCard">
            <text className="FilterSection__title">{STRINGS.dashboard.challenges.groupPresets}</text>
            <view className="ChipGrid">
              {CHALLENGE_PRESETS.map((preset) => (
                <view
                  key={preset.id}
                  className={
                    selectedPresetId === preset.id ? 'Chip Chip--active' : 'Chip'
                  }
                  bindtap={() => applyPreset(preset)}
                >
                  <text
                    className={
                      selectedPresetId === preset.id
                        ? 'Chip__text Chip__text--active'
                        : 'Chip__text'
                    }
                  >
                    {preset.label}
                  </text>
                </view>
              ))}
            </view>
          </view>

          <view className="FilterSection FilterGroupCard">
            <text className="FilterSection__title">{STRINGS.dashboard.challenges.groupDetails}</text>

            <view className="ChallengeFormSection">
              <text className="CardLabel">{STRINGS.dashboard.challenges.fieldTitle}</text>
              <input
                key={`chl-title-${formKey}`}
                className="TextInput"
                placeholder={STRINGS.dashboard.challenges.fieldTitlePlaceholder}
                maxlength={60}
                default-value={title}
                bindinput={(e: { detail: { value: string } }) => {
                  setTitle(e.detail.value);
                  setSelectedPresetId(null);
                }}
              />
            </view>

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
                <text className="CardLabel">
                  {type === 'hours'
                    ? STRINGS.dashboard.challenges.fieldTargetHours
                    : STRINGS.dashboard.challenges.fieldTargetDays}
                </text>
                <input
                  key={`chl-target-${formKey}-${type}`}
                  className="TextInput"
                  type="digit"
                  placeholder={type === 'hours' ? '50' : '30'}
                  default-value={targetInput}
                  bindinput={(e: { detail: { value: string } }) =>
                    setTargetInput(e.detail.value)
                  }
                />
              </view>
              <view className="ChallengeTwoCol__item">
                <text className="CardLabel">{STRINGS.dashboard.challenges.fieldDurationDays}</text>
                <input
                  key={`chl-days-${formKey}`}
                  className="TextInput"
                  type="digit"
                  placeholder="30"
                  default-value={durationDaysInput}
                  bindinput={(e: { detail: { value: string } }) =>
                    setDurationDaysInput(e.detail.value)
                  }
                />
              </view>
            </view>
          </view>

          <view className="FilterSection FilterGroupCard">
            <text className="FilterSection__title">{STRINGS.dashboard.challenges.groupScope}</text>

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
                  <text className="FormStatusPill__text">{STRINGS.common.scope.allLanguages}</text>
                </view>
              </view>
            </view>

            <view className="ChallengeFormSection">
              <text className="CardLabel">{STRINGS.dashboard.challenges.fieldCategory}</text>
              <view className="ChipGrid">
                {CATEGORY_OPTIONS.map((opt) => (
                  <view
                    key={opt.id}
                    className={category === opt.id ? 'Chip Chip--active' : 'Chip'}
                    bindtap={() => setCategory(opt.id)}
                  >
                    <text
                      className={
                        category === opt.id
                          ? 'Chip__text Chip__text--active'
                          : 'Chip__text'
                      }
                    >
                      {opt.label}
                    </text>
                  </view>
                ))}
              </view>
            </view>
          </view>

          {formError.length > 0 && <text className="FormErrorText">{formError}</text>}
        </view>
      </BottomSheet>
    </view>
  );
}
