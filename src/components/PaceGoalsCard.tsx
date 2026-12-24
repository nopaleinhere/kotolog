import { useMemo, useState } from '@lynx-js/react';

import { LANGUAGE_MAP } from '../constants/immersion';
import { formatDuration } from '../services/analytics';
import {
  evaluateCustomGoal,
  formatShortDateId,
  getMonthlyProgress,
  getRollingAverageDailyMinutes,
  getWeeklyProgress,
} from '../services/pacePredictor';
import type { KotoLogStore } from '../state/useKotoLogStore';
import type { LanguageCode } from '../types/immersion';
import { ProgressBar } from './ProgressBar';

interface PaceGoalsCardProps {
  store: KotoLogStore;
  todayKey: string;
}

const WEEKLY_PRESETS_HOURS = [5, 7, 10, 14] as const;
const MONTHLY_PRESETS_HOURS = [20, 30, 45, 60] as const;

export function PaceGoalsCard({ store, todayKey }: PaceGoalsCardProps) {
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetKey, setSheetKey] = useState(0);
  const [weeklyHoursInput, setWeeklyHoursInput] = useState('');
  const [monthlyHoursInput, setMonthlyHoursInput] = useState('');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalHours, setGoalHours] = useState('50');
  const [goalLang, setGoalLang] = useState<LanguageCode | 'all'>(store.selectedLanguage);
  const [goalDeadline, setGoalDeadline] = useState('');
  const [formError, setFormError] = useState('');

  const effectiveLang: LanguageCode | 'all' = scope === 'active' ? store.selectedLanguage : 'all';
  const activeLangMeta = LANGUAGE_MAP[store.selectedLanguage];

  const weekly = useMemo(
    () =>
      getWeeklyProgress(
        store.logs,
        todayKey,
        store.paceGoals.weeklyTargetMinutes,
        effectiveLang,
      ),
    [store.logs, todayKey, store.paceGoals.weeklyTargetMinutes, effectiveLang],
  );

  const monthly = useMemo(
    () =>
      getMonthlyProgress(
        store.logs,
        todayKey,
        store.paceGoals.monthlyTargetMinutes,
        effectiveLang,
      ),
    [store.logs, todayKey, store.paceGoals.monthlyTargetMinutes, effectiveLang],
  );

  const avgDaily14d = useMemo(
    () => getRollingAverageDailyMinutes(store.logs, todayKey, 14, effectiveLang),
    [store.logs, todayKey, effectiveLang],
  );

  const evaluatedCustomGoals = useMemo(
    () => store.paceGoals.customGoals.map((goal) => evaluateCustomGoal(goal, store.logs, todayKey)),
    [store.paceGoals.customGoals, store.logs, todayKey],
  );

  const openSheet = () => {
    setWeeklyHoursInput(String(Math.round((store.paceGoals.weeklyTargetMinutes / 60) * 10) / 10));
    setMonthlyHoursInput(String(Math.round((store.paceGoals.monthlyTargetMinutes / 60) * 10) / 10));
    setGoalTitle('');
    setGoalHours('50');
    setGoalLang(store.selectedLanguage);
    setGoalDeadline('');
    setFormError('');
    setSheetKey((k) => k + 1);
    setSheetOpen(true);
  };

  const handleSaveTargets = () => {
    const wHours = Number(weeklyHoursInput.replace(',', '.'));
    const mHours = Number(monthlyHoursInput.replace(',', '.'));
    if (!Number.isFinite(wHours) || wHours < 0.5) {
      setFormError('Target mingguan minimal 0.5 jam.');
      return;
    }
    if (!Number.isFinite(mHours) || mHours < 1) {
      setFormError('Target bulanan minimal 1 jam.');
      return;
    }
    store.updateWeeklyMonthlyGoals(Math.round(wHours * 60), Math.round(mHours * 60));

    const cleanTitle = goalTitle.trim();
    if (cleanTitle.length > 0) {
      const gHours = Number(goalHours.replace(',', '.'));
      if (!Number.isFinite(gHours) || gHours < 1) {
        setFormError('Target jam untuk target kustom minimal 1 jam.');
        return;
      }
      const deadline = goalDeadline.trim();
      if (deadline.length > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
        setFormError('Format deadline harus YYYY-MM-DD (contoh: 2027-07-06).');
        return;
      }
      store.addCustomGoal({
        title: cleanTitle,
        targetMinutes: Math.round(gHours * 60),
        language: goalLang,
        ...(deadline.length > 0 ? { deadlineDateKey: deadline } : {}),
      });
    }

    setSheetOpen(false);
    setFormError('');
  };

  return (
    <view className="Card PaceGoalsCard" data-testid="pace-goals-card">
      <view className="RowBetween">
        <view className="PaceGoalsCard__headerText">
          <text className="SectionTitle">Target & Pace Predictor</text>
          <text className="MutedText">
            {`Rata-rata 14 hari: ${formatDuration(avgDaily14d)}/hari`}
          </text>
        </view>
        <view
          data-testid="open-pace-goals-sheet-btn"
          className="CatalogAddBtn"
          bindtap={openSheet}
        >
          <text className="CatalogAddBtn__text">Atur</text>
        </view>
      </view>

      <view className="CatalogFilterBar">
        <view
          data-testid="pace-scope-active"
          className={scope === 'active' ? 'CatalogFilterChip CatalogFilterChip--active' : 'CatalogFilterChip'}
          bindtap={() => setScope('active')}
        >
          <text
            className={
              scope === 'active'
                ? 'CatalogFilterChip__text CatalogFilterChip__text--active'
                : 'CatalogFilterChip__text'
            }
          >
            {activeLangMeta.label}
          </text>
        </view>
        <view
          data-testid="pace-scope-all"
          className={scope === 'all' ? 'CatalogFilterChip CatalogFilterChip--active' : 'CatalogFilterChip'}
          bindtap={() => setScope('all')}
        >
          <text
            className={
              scope === 'all'
                ? 'CatalogFilterChip__text CatalogFilterChip__text--active'
                : 'CatalogFilterChip__text'
            }
          >
            Semua Bahasa
          </text>
        </view>
      </view>

      <view className="PacePeriodList">
        <view className="PacePeriodBox">
          <view className="RowBetween">
            <text className="PacePeriodBox__title">Target Mingguan</text>
            <text className="AccentText">{`${weekly.percent}%`}</text>
          </view>
          <ProgressBar
            percentage={weekly.percent}
            color={weekly.percent >= 100 ? '#34D399' : '#38BDF8'}
          />
          <view className="RowBetween">
            <text className="MutedText">
              {`${formatDuration(weekly.currentMinutes)} / ${formatDuration(weekly.targetMinutes)}`}
            </text>
            <text className="MutedText">
              {weekly.remainingMinutes === 0
                ? 'Target tercapai!'
                : `Sisa ${formatDuration(weekly.remainingMinutes)}`}
            </text>
          </view>
        </view>

        <view className="PacePeriodBox">
          <view className="RowBetween">
            <text className="PacePeriodBox__title">Target Bulanan</text>
            <text className="AccentText">{`${monthly.percent}%`}</text>
          </view>
          <ProgressBar
            percentage={monthly.percent}
            color={monthly.percent >= 100 ? '#34D399' : '#818CF8'}
          />
          <view className="RowBetween">
            <text className="MutedText">
              {`${formatDuration(monthly.currentMinutes)} / ${formatDuration(monthly.targetMinutes)}`}
            </text>
            <text className="MutedText">
              {monthly.remainingMinutes === 0
                ? 'Target tercapai!'
                : `Sisa ${formatDuration(monthly.remainingMinutes)}`}
            </text>
          </view>
        </view>
      </view>

      <view className="PaceCustomSection">
        <view className="RowBetween">
          <text className="CardLabel">Target Kustom & Prediksi</text>
          <text className="MutedText">{`${evaluatedCustomGoals.length} target`}</text>
        </view>

        {evaluatedCustomGoals.length === 0 ? (
          <text className="MutedText">
            Tambahkan target seperti "100 jam sebelum JLPT" lewat tombol Atur untuk melihat estimasi tanggal tercapai.
          </text>
        ) : (
          <view className="PaceCustomList">
            {evaluatedCustomGoals.map(({ goal, currentMinutes, percent, prediction }) => {
              const langLabel =
                goal.language === 'all' ? 'Semua' : LANGUAGE_MAP[goal.language].label;
              const pillClass =
                prediction.status === 'completed'
                  ? 'PaceStatusPill PaceStatusPill--done'
                  : prediction.status === 'behind'
                    ? 'PaceStatusPill PaceStatusPill--warn'
                    : 'PaceStatusPill PaceStatusPill--track';
              const pillText =
                prediction.status === 'completed'
                  ? 'Tercapai'
                  : prediction.status === 'no_pace'
                    ? 'Butuh data 14h'
                    : prediction.status === 'behind' && prediction.requiredDailyMinutesForDeadline
                      ? `Perlu ${formatDuration(prediction.requiredDailyMinutesForDeadline)}/hari`
                      : prediction.estimatedDateKey
                        ? `Est. ${formatShortDateId(prediction.estimatedDateKey)}`
                        : 'Berjalan';

              return (
                <view key={goal.id} className="PaceCustomItem">
                  <view className="RowBetween">
                    <view className="PaceCustomItem__info">
                      <text className="PaceCustomItem__title">{goal.title}</text>
                      <text className="MutedText">
                        {`${langLabel}${goal.deadlineDateKey ? ` • Target ${formatShortDateId(goal.deadlineDateKey)}` : ''}`}
                      </text>
                    </view>
                    <view className={pillClass}>
                      <text className="PaceStatusPill__text">{pillText}</text>
                    </view>
                  </view>

                  <ProgressBar
                    percentage={percent}
                    color={
                      prediction.status === 'completed'
                        ? '#34D399'
                        : prediction.status === 'behind'
                          ? '#F59E0B'
                          : '#38BDF8'
                    }
                  />

                  <view className="RowBetween">
                    <text className="MutedText">
                      {`${formatDuration(currentMinutes)} / ${formatDuration(goal.targetMinutes)} (${percent}%)`}
                    </text>
                    <view
                      data-testid={`delete-goal-${goal.id}`}
                      bindtap={() => store.deleteCustomGoal(goal.id)}
                    >
                      <text className="PaceDeleteLink">Hapus</text>
                    </view>
                  </view>
                </view>
              );
            })}
          </view>
        )}
      </view>

      {sheetOpen && (
        <view
          className="ModalBackdrop ModalBackdrop--sheet ModalBackdrop--catalog ModalBackdrop--enter"
          bindtap={() => setSheetOpen(false)}
        >
          <view
            className="CatalogFormSheet ModalSheet--enter"
            data-testid="pace-goals-sheet"
            catchtap={() => {}}
          >
            <view className="BottomSheetHandle" />
            <view className="RowBetween">
              <view className="CatalogFormSheet__headerText">
                <text className="SectionTitle">Atur Target & Prediksi</text>
                <text className="MutedText">Sesuaikan target mingguan, bulanan, atau kustom</text>
              </view>
              <view className="FilterCloseIconBtn" bindtap={() => setSheetOpen(false)}>
                <text className="FilterCloseIconBtn__text">✕</text>
              </view>
            </view>

            <scroll-view scroll-orientation="vertical" className="PaceSheetScroll">
              <view className="CatalogFormFields">
                <view className="EditLogField">
                  <text className="CardLabel">Target Mingguan (Jam)</text>
                  <view className="CatalogFilterBar">
                    {WEEKLY_PRESETS_HOURS.map((h) => (
                      <view
                        key={h}
                        className={
                          weeklyHoursInput === String(h)
                            ? 'CatalogFilterChip CatalogFilterChip--active'
                            : 'CatalogFilterChip'
                        }
                        bindtap={() => {
                          setWeeklyHoursInput(String(h));
                          setSheetKey((k) => k + 1);
                        }}
                      >
                        <text
                          className={
                            weeklyHoursInput === String(h)
                              ? 'CatalogFilterChip__text CatalogFilterChip__text--active'
                              : 'CatalogFilterChip__text'
                          }
                        >
                          {`${h}j`}
                        </text>
                      </view>
                    ))}
                  </view>
                  <input
                    key={`weekly-h-${sheetKey}`}
                    className="TextInput"
                    type="digit"
                    default-value={weeklyHoursInput}
                    placeholder="Contoh: 7"
                    bindinput={(e) => {
                      setWeeklyHoursInput(e.detail.value);
                      if (formError) setFormError('');
                    }}
                  />
                </view>

                <view className="EditLogField">
                  <text className="CardLabel">Target Bulanan (Jam)</text>
                  <view className="CatalogFilterBar">
                    {MONTHLY_PRESETS_HOURS.map((h) => (
                      <view
                        key={h}
                        className={
                          monthlyHoursInput === String(h)
                            ? 'CatalogFilterChip CatalogFilterChip--active'
                            : 'CatalogFilterChip'
                        }
                        bindtap={() => {
                          setMonthlyHoursInput(String(h));
                          setSheetKey((k) => k + 1);
                        }}
                      >
                        <text
                          className={
                            monthlyHoursInput === String(h)
                              ? 'CatalogFilterChip__text CatalogFilterChip__text--active'
                              : 'CatalogFilterChip__text'
                          }
                        >
                          {`${h}j`}
                        </text>
                      </view>
                    ))}
                  </view>
                  <input
                    key={`monthly-h-${sheetKey}`}
                    className="TextInput"
                    type="digit"
                    default-value={monthlyHoursInput}
                    placeholder="Contoh: 30"
                    bindinput={(e) => {
                      setMonthlyHoursInput(e.detail.value);
                      if (formError) setFormError('');
                    }}
                  />
                </view>

                <view className="PaceSheetDivider" />

                <view className="EditLogField">
                  <text className="CardLabel">Tambah Target Kustom (Opsional)</text>
                  <input
                    key={`goal-title-${sheetKey}`}
                    data-testid="pace-goal-title-input"
                    className="TextInput"
                    default-value={goalTitle}
                    placeholder="Contoh: 100 jam sebelum JLPT N3"
                    maxlength={50}
                    bindinput={(e) => {
                      setGoalTitle(e.detail.value);
                      if (formError) setFormError('');
                    }}
                  />
                </view>

                <view className="ButtonRow">
                  <view className="EditLogField ButtonFlex">
                    <text className="CardLabel">Target (Jam)</text>
                    <input
                      key={`goal-hours-${sheetKey}`}
                      className="TextInput"
                      type="digit"
                      default-value={goalHours}
                      placeholder="50"
                      bindinput={(e) => setGoalHours(e.detail.value)}
                    />
                  </view>
                  <view className="EditLogField ButtonFlex">
                    <text className="CardLabel">Deadline (YYYY-MM-DD)</text>
                    <input
                      key={`goal-deadline-${sheetKey}`}
                      className="TextInput"
                      default-value={goalDeadline}
                      placeholder="2027-07-06"
                      maxlength={10}
                      bindinput={(e) => setGoalDeadline(e.detail.value)}
                    />
                  </view>
                </view>

                <view className="EditLogField">
                  <text className="CardLabel">Cakupan Bahasa</text>
                  <view className="CatalogStatusToggle">
                    <view
                      className={
                        goalLang !== 'all'
                          ? 'CatalogStatusOption CatalogStatusOption--active'
                          : 'CatalogStatusOption'
                      }
                      bindtap={() => setGoalLang(store.selectedLanguage)}
                    >
                      <text
                        className={
                          goalLang !== 'all'
                            ? 'CatalogStatusOption__text CatalogStatusOption__text--active'
                            : 'CatalogStatusOption__text'
                        }
                      >
                        {activeLangMeta.label}
                      </text>
                    </view>
                    <view
                      className={
                        goalLang === 'all'
                          ? 'CatalogStatusOption CatalogStatusOption--active'
                          : 'CatalogStatusOption'
                      }
                      bindtap={() => setGoalLang('all')}
                    >
                      <text
                        className={
                          goalLang === 'all'
                            ? 'CatalogStatusOption__text CatalogStatusOption__text--active'
                            : 'CatalogStatusOption__text'
                        }
                      >
                        Semua Bahasa
                      </text>
                    </view>
                  </view>
                </view>

                {formError.length > 0 && (
                  <text className="AuthFieldError">{formError}</text>
                )}
              </view>
            </scroll-view>

            <view className="ButtonRow CatalogFormActions">
              <view className="SecondaryButton ButtonFlex" bindtap={() => setSheetOpen(false)}>
                <text className="SecondaryButton__text">Batal</text>
              </view>
              <view
                data-testid="pace-goals-save-btn"
                className="PrimaryButton ButtonFlex"
                bindtap={handleSaveTargets}
              >
                <text className="PrimaryButton__text">Simpan</text>
              </view>
            </view>
          </view>
        </view>
      )}
    </view>
  );
}
