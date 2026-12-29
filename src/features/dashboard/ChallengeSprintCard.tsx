import { useMemo, useState } from '@lynx-js/react';

import { BottomSheet } from '../../shared/components/BottomSheet';
import { ProgressBar } from '../../shared/components/ProgressBar';
import { LANGUAGE_MAP } from '../../shared/constants/immersion';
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
  { id: 'all', label: 'Semua' },
  { id: 'listening_active', label: 'Listening' },
  { id: 'reading', label: 'Reading' },
  { id: 'shadowing', label: 'Shadowing' },
  { id: 'anki', label: 'Anki' },
];

export function ChallengeSprintCard({ store, todayKey }: ChallengeSprintCardProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ChallengeSprintType>('active_days');
  const [targetInput, setTargetInput] = useState('30');
  const [durationDaysInput, setDurationDaysInput] = useState('30');
  const [language, setLanguage] = useState<LanguageCode | 'all'>(store.selectedLanguage);
  const [category, setCategory] = useState<ImmersionCategory | 'all'>('all');
  const [formError, setFormError] = useState('');

  const evaluations = useMemo(
    () => store.challenges.map((ch) => evaluateChallenge(ch, store.logs, todayKey)),
    [store.challenges, store.logs, todayKey],
  );

  const openCreateSheet = () => {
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
      setFormError('Judul tantangan wajib diisi.');
      return;
    }
    const parsedTarget = Number(targetInput.replace(',', '.'));
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      setFormError(type === 'hours' ? 'Target jam minimal 1.' : 'Target hari minimal 1.');
      return;
    }
    const parsedDays = Math.round(Number(durationDaysInput.replace(',', '.')));
    if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 365) {
      setFormError('Durasi sprint antara 1 hingga 365 hari.');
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
          <text className="SectionTitle">Tantangan &amp; Sprint</text>
          <text className="MutedText">
            {evaluations.length === 0
              ? 'Buat sprint bulanan agar imersi makin konsisten'
              : `${activeCount} aktif • ${evaluations.length} total`}
          </text>
        </view>
        <view
          data-testid="open-challenge-sheet-btn"
          className="CatalogAddBtn"
          bindtap={openCreateSheet}
        >
          <text className="CatalogAddBtn__text">+ Buat</text>
        </view>
      </view>

      {evaluations.length === 0 ? (
        <view className="ChallengeEmpty">
          <text className="MutedText">
            Coba 30-Day Listening Sprint atau 100-Hour Reading Challenge.
          </text>
        </view>
      ) : (
        <view className="ChallengeList">
          {evaluations.slice(0, 4).map((ev) => {
            const langLabel =
              ev.challenge.language === 'all'
                ? 'Semua bahasa'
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
                  ? '#94A3B8'
                  : '#38BDF8';

            return (
              <view key={ev.challenge.id} className="ChallengeItem">
                <view className="RowBetween">
                  <view className="ChallengeItem__info">
                    <text className="ChallengeItem__title">{ev.challenge.title}</text>
                    <text className="MutedText">{`${langLabel}${catLabel}`}</text>
                  </view>
                  <view className={pillClass}>
                    <text className={ev.status === 'expired' ? 'ChallengePillExpired__text' : 'PaceStatusPill__text'}>
                      {ev.badgeLabel}
                    </text>
                  </view>
                </view>
                <ProgressBar percentage={ev.percent} color={barColor} />
                <view className="RowBetween">
                  <text className="MutedText">
                    {`${ev.formattedCurrent} / ${ev.formattedTarget} (${ev.percent}%)`}
                  </text>
                  <view
                    data-testid={`delete-challenge-${ev.challenge.id}`}
                    bindtap={() => store.deleteChallenge(ev.challenge.id)}
                  >
                    <text className="PaceDeleteLink">Hapus</text>
                  </view>
                </view>
              </view>
            );
          })}
        </view>
      )}

      <BottomSheet
        visible={sheetOpen}
        title="Buat Tantangan Baru"
        subtitle="Pilih preset atau atur target sprint personal"
        onClose={() => setSheetOpen(false)}
        footer={
          <view className="ButtonRow">
            <view className="SecondaryButton" bindtap={() => setSheetOpen(false)}>
              <text className="SecondaryButton__text">Batal</text>
            </view>
            <view
              data-testid="save-challenge-btn"
              className="PrimaryButton"
              bindtap={handleSave}
            >
              <text className="PrimaryButton__text">Mulai Sprint</text>
            </view>
          </view>
        }
      >
        <view className="ChallengeFormSection">
          <text className="CardLabel">Preset Cepat</text>
          <view className="CatalogFilterBar">
            {CHALLENGE_PRESETS.map((preset) => (
              <view
                key={preset.id}
                className="CatalogFilterChip"
                bindtap={() => applyPreset(preset)}
              >
                <text className="CatalogFilterChip__text">{preset.label}</text>
              </view>
            ))}
          </view>
        </view>

        <view className="ChallengeFormSection">
          <text className="CardLabel">Judul Tantangan</text>
          <input
            key={`chl-title-${formKey}`}
            className="CatalogInput"
            placeholder="Contoh: 30-Day Listening Sprint"
            default-value={title}
            bindinput={(e: { detail: { value: string } }) => setTitle(e.detail.value)}
          />
        </view>

        <view className="ChallengeFormSection">
          <text className="CardLabel">Jenis Target</text>
          <view className="FormStatusRow">
            <view
              className={type === 'active_days' ? 'FormStatusPill FormStatusPill--sky' : 'FormStatusPill'}
              bindtap={() => setType('active_days')}
            >
              <text className="FormStatusPill__text">Hari Aktif</text>
            </view>
            <view
              className={type === 'hours' ? 'FormStatusPill FormStatusPill--emerald' : 'FormStatusPill'}
              bindtap={() => setType('hours')}
            >
              <text className="FormStatusPill__text">Total Jam</text>
            </view>
          </view>
        </view>

        <view className="MetricGrid">
          <view className="ChallengeFormSection">
            <text className="CardLabel">{type === 'hours' ? 'Target Jam' : 'Target Hari'}</text>
            <input
              key={`chl-target-${formKey}-${type}`}
              className="CatalogInput"
              type="number"
              placeholder={type === 'hours' ? '50' : '30'}
              default-value={targetInput}
              bindinput={(e: { detail: { value: string } }) => setTargetInput(e.detail.value)}
            />
          </view>
          <view className="ChallengeFormSection">
            <text className="CardLabel">Durasi (Hari)</text>
            <input
              key={`chl-days-${formKey}`}
              className="CatalogInput"
              type="number"
              placeholder="30"
              default-value={durationDaysInput}
              bindinput={(e: { detail: { value: string } }) =>
                setDurationDaysInput(e.detail.value)
              }
            />
          </view>
        </view>

        <view className="ChallengeFormSection">
          <text className="CardLabel">Bahasa</text>
          <view className="FormStatusRow">
            <view
              className={language === store.selectedLanguage ? 'FormStatusPill FormStatusPill--sky' : 'FormStatusPill'}
              bindtap={() => setLanguage(store.selectedLanguage)}
            >
              <text className="FormStatusPill__text">{LANGUAGE_MAP[store.selectedLanguage].label}</text>
            </view>
            <view
              className={language === 'all' ? 'FormStatusPill FormStatusPill--slate' : 'FormStatusPill'}
              bindtap={() => setLanguage('all')}
            >
              <text className="FormStatusPill__text">Semua Bahasa</text>
            </view>
          </view>
        </view>

        <view className="ChallengeFormSection">
          <text className="CardLabel">Fokus Kategori</text>
          <view className="CatalogFilterBar">
            {CATEGORY_OPTIONS.map((opt) => (
              <view
                key={opt.id}
                className={category === opt.id ? 'CatalogFilterChip CatalogFilterChip--active' : 'CatalogFilterChip'}
                bindtap={() => setCategory(opt.id)}
              >
                <text
                  className={
                    category === opt.id
                      ? 'CatalogFilterChip__text CatalogFilterChip__text--active'
                      : 'CatalogFilterChip__text'
                  }
                >
                  {opt.label}
                </text>
              </view>
            ))}
          </view>
        </view>

        {formError.length > 0 && <text className="FormErrorText">{formError}</text>}
      </BottomSheet>
    </view>
  );
}
