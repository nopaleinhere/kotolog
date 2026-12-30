import { useMemo, useState } from '@lynx-js/react';

import { LANGUAGE_MAP } from '../../../shared/constants/immersion';
import { formatDuration } from '../../../shared/services/analytics';
import { formatCompactHours } from '../../../shared/services/dateUtils';
import {
  evaluateCustomGoal,
  formatShortDateId,
  getMonthlyProgress,
  getRollingAverageDailyMinutes,
  getWeeklyProgress,
} from '../logic/pacePredictor';
import type { KotoLogStore } from '../../../state/useKotoLogStore';
import type { LanguageCode } from '../../../shared/types/immersion';
import { AppButton } from '../../../shared/components/AppButton';
import { FormScreen } from '../../../shared/components/FormScreen';
import { IconButton } from '../../../shared/components/IconButton';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { formatString, STRINGS } from '../../../shared/locales';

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
  const deleteIconColor = store.settings.theme === 'light' ? '#dc2626' : '#f87171';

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
      setFormError(STRINGS.stats.paceGoals.minWeeklyHours);
      return;
    }
    if (!Number.isFinite(mHours) || mHours < 1) {
      setFormError(STRINGS.stats.paceGoals.minMonthlyHours);
      return;
    }
    store.updateWeeklyMonthlyGoals(Math.round(wHours * 60), Math.round(mHours * 60));

    const cleanTitle = goalTitle.trim();
    if (cleanTitle.length > 0) {
      const gHours = Number(goalHours.replace(',', '.'));
      if (!Number.isFinite(gHours) || gHours < 1) {
        setFormError(STRINGS.stats.paceGoals.minCustomHours);
        return;
      }
      const deadline = goalDeadline.trim();
      if (deadline.length > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
        setFormError(STRINGS.stats.paceGoals.invalidDeadline);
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
          <text className="SectionTitle">{STRINGS.stats.ui.targetPacePredictor}</text>
          <text className="MutedText">
            {formatString(STRINGS.stats.paceGoals.avgDaily14d, {
              duration: formatDuration(avgDaily14d),
            })}
          </text>
        </view>
        <AppButton
          variant="add"
          testId="open-pace-goals-sheet-btn"
          label={STRINGS.stats.ui.atur}
          onPress={openSheet}
        />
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
          >{STRINGS.stats.ui.semuaBahasa}</text>
        </view>
      </view>

      <view className="PacePeriodList">
        <view className="PacePeriodBox">
          <view className="RowBetween">
            <text className="PacePeriodBox__title">{STRINGS.stats.ui.targetMingguan}</text>
            <text
              className={
                weekly.percent >= 100 ? 'CardInfoMeta CardInfoMeta--done' : 'CardInfoMeta'
              }
            >
              {`${weekly.percent}%`}
            </text>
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
                ? STRINGS.stats.overview.goalReachedShort
                : formatString(STRINGS.stats.overview.remainingShort, {
                    duration: formatDuration(weekly.remainingMinutes),
                  })}
            </text>
          </view>
        </view>

        <view className="PacePeriodBox">
          <view className="RowBetween">
            <text className="PacePeriodBox__title">{STRINGS.stats.ui.targetBulanan}</text>
            <text
              className={
                monthly.percent >= 100 ? 'CardInfoMeta CardInfoMeta--done' : 'CardInfoMeta'
              }
            >
              {`${monthly.percent}%`}
            </text>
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
                ? STRINGS.stats.overview.goalReachedShort
                : formatString(STRINGS.stats.overview.remainingShort, {
                    duration: formatDuration(monthly.remainingMinutes),
                  })}
            </text>
          </view>
        </view>
      </view>

      <view className="PaceCustomSection">
        <view className="RowBetween">
          <text className="CardLabel">{STRINGS.stats.ui.targetKustomPrediksi}</text>
          <text className="MutedText">
            {formatString(STRINGS.stats.overview.goalCount, {
              count: evaluatedCustomGoals.length,
            })}
          </text>
        </view>

        {evaluatedCustomGoals.length === 0 ? (
          <text className="MutedText">{STRINGS.stats.ui.tambahkanTargetSeperti100}</text>
        ) : (
          <view className="PaceCustomList">
            {evaluatedCustomGoals.map(({ goal, currentMinutes, percent, prediction }) => {
              const langLabel =
                goal.language === 'all'
                  ? STRINGS.common.scope.all
                  : LANGUAGE_MAP[goal.language].label;
              const statusTextClass =
                prediction.status === 'completed'
                  ? 'PaceStatusText PaceStatusText--done'
                  : prediction.status === 'behind'
                    ? 'PaceStatusText PaceStatusText--warn'
                    : 'PaceStatusText PaceStatusText--track';
              const statusText =
                prediction.status === 'completed'
                  ? STRINGS.stats.overview.reached
                  : prediction.status === 'no_pace'
                    ? STRINGS.stats.overview.needData14d
                    : prediction.status === 'behind' && prediction.requiredDailyMinutesForDeadline
                      ? formatString(STRINGS.stats.overview.needDailyPace, {
                          duration: formatDuration(prediction.requiredDailyMinutesForDeadline),
                        })
                      : prediction.estimatedDateKey
                        ? formatString(STRINGS.stats.overview.estimatedDate, {
                            date: formatShortDateId(prediction.estimatedDateKey),
                          })
                        : STRINGS.stats.overview.ongoingShort;

              return (
                <view key={goal.id} className="PaceCustomItem">
                  <view className="RowBetween">
                    <view className="PaceCustomItem__info">
                      <text className="PaceCustomItem__title">{goal.title}</text>
                      <text className="MutedText">
                        {`${langLabel}${
                          goal.deadlineDateKey
                            ? ` • ${formatString(STRINGS.stats.overview.targetDate, {
                                date: formatShortDateId(goal.deadlineDateKey),
                              })}`
                            : ''
                        }`}
                      </text>
                    </view>
                    <view className="PaceCustomItem__actions">
                      <IconButton
                        variant="compact"
                        icon="trash"
                        iconSize={14}
                        iconColor={deleteIconColor}
                        testId={`delete-goal-${goal.id}`}
                        onPress={() => store.deleteCustomGoal(goal.id)}
                      />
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
                    <text className={statusTextClass}>{statusText}</text>
                  </view>
                </view>
              );
            })}
          </view>
        )}
      </view>

      <FormScreen
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={STRINGS.stats.ui.aturTargetPrediksi}
        subtitle={STRINGS.stats.ui.sesuaikanTargetMingguanBulanan}
        testId="pace-goals-sheet"
        elevated
        scrollable
        footer={
          <>
            <AppButton
              variant="secondary"
              label={STRINGS.stats.ui.batal}
              onPress={() => setSheetOpen(false)}
            />
            <AppButton
              variant="primary"
              testId="pace-goals-save-btn"
              label={STRINGS.stats.ui.simpan}
              onPress={handleSaveTargets}
            />
          </>
        }
      >
        <view className="EditLogSheet__content">
          {/* Card 1: Target Rutin (Mingguan & Bulanan) */}
          <view className="EditLogCard">
            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.stats.ui.targetMingguanJam}</text>
              <view className="ChipGrid">
                {WEEKLY_PRESETS_HOURS.map((h) => (
                  <view
                    key={h}
                    className={weeklyHoursInput === String(h) ? 'Chip Chip--active' : 'Chip'}
                    bindtap={() => {
                      setWeeklyHoursInput(String(h));
                      setSheetKey((k) => k + 1);
                    }}
                  >
                    <text
                      className={
                        weeklyHoursInput === String(h) ? 'Chip__text Chip__text--active' : 'Chip__text'
                      }
                    >
                      {formatCompactHours(h * 60)}
                    </text>
                  </view>
                ))}
              </view>
              <input
                key={`weekly-h-${sheetKey}`}
                className="TextInput"
                type="digit"
                default-value={weeklyHoursInput}
                placeholder={STRINGS.stats.ui.contoh7}
                bindinput={(e) => {
                  setWeeklyHoursInput(e.detail.value);
                  if (formError) setFormError('');
                }}
              />
            </view>

            <view className="EditLogDivider" />

            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.stats.ui.targetBulananJam}</text>
              <view className="ChipGrid">
                {MONTHLY_PRESETS_HOURS.map((h) => (
                  <view
                    key={h}
                    className={monthlyHoursInput === String(h) ? 'Chip Chip--active' : 'Chip'}
                    bindtap={() => {
                      setMonthlyHoursInput(String(h));
                      setSheetKey((k) => k + 1);
                    }}
                  >
                    <text
                      className={
                        monthlyHoursInput === String(h) ? 'Chip__text Chip__text--active' : 'Chip__text'
                      }
                    >
                      {formatCompactHours(h * 60)}
                    </text>
                  </view>
                ))}
              </view>
              <input
                key={`monthly-h-${sheetKey}`}
                className="TextInput"
                type="digit"
                default-value={monthlyHoursInput}
                placeholder={STRINGS.stats.ui.contoh30}
                bindinput={(e) => {
                  setMonthlyHoursInput(e.detail.value);
                  if (formError) setFormError('');
                }}
              />
            </view>
          </view>

          {/* Card 2: Tambah Target Kustom (Opsional) */}
          <view className="EditLogCard">
            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.stats.ui.tambahTargetKustomOpsional}</text>
              <input
                key={`goal-title-${sheetKey}`}
                data-testid="pace-goal-title-input"
                className="TextInput"
                default-value={goalTitle}
                placeholder={STRINGS.stats.ui.contoh100JamSebelum}
                maxlength={50}
                bindinput={(e) => {
                  setGoalTitle(e.detail.value);
                  if (formError) setFormError('');
                }}
              />
            </view>

            <view className="ButtonRow">
              <view className="EditLogField ButtonFlex">
                <text className="CardLabel">{STRINGS.stats.ui.targetJam}</text>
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
                <text className="CardLabel">{STRINGS.stats.ui.deadlineYyyyMmDd}</text>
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

            <view className="EditLogDivider" />

            <view className="EditLogField">
              <text className="CardLabel">{STRINGS.stats.ui.cakupanBahasa}</text>
              <view className="FormStatusRow">
                <view
                  className={
                    goalLang !== 'all'
                      ? 'FormStatusPill FormStatusPill--sky'
                      : 'FormStatusPill'
                  }
                  bindtap={() => setGoalLang(store.selectedLanguage)}
                >
                  <text className="FormStatusPill__text">{activeLangMeta.label}</text>
                </view>
                <view
                  className={
                    goalLang === 'all'
                      ? 'FormStatusPill FormStatusPill--sky'
                      : 'FormStatusPill'
                  }
                  bindtap={() => setGoalLang('all')}
                >
                  <text className="FormStatusPill__text">{STRINGS.stats.ui.semuaBahasa}</text>
                </view>
              </view>
            </view>
          </view>

          {formError.length > 0 && (
            <text className="AuthFieldError">{formError}</text>
          )}
        </view>
      </FormScreen>
    </view>
  );
}
