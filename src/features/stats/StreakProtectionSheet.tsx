import { useState } from '@lynx-js/react';

import { BottomSheet } from '../../shared/components/BottomSheet';
import { getDateProtection, getMonthlyFreezeUsage, shiftDateKey } from '../../shared/services/analytics';
import type { KotoLogStore } from '../../state/useKotoLogStore';

interface StreakProtectionSheetProps {
  visible: boolean;
  store: KotoLogStore;
  todayKey: string;
  loggedToday: boolean;
  loggedYesterday: boolean;
  onClose: () => void;
}

const WEEKDAY_OPTIONS: readonly { id: number; label: string }[] = [
  { id: 0, label: 'Min' },
  { id: 1, label: 'Sen' },
  { id: 2, label: 'Sel' },
  { id: 3, label: 'Rab' },
  { id: 4, label: 'Kam' },
  { id: 5, label: 'Jum' },
  { id: 6, label: 'Sab' },
];

export function StreakProtectionSheet({
  visible,
  store,
  todayKey,
  loggedToday,
  loggedYesterday,
  onClose,
}: StreakProtectionSheetProps) {
  const [feedback, setFeedback] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const protection = store.streakProtection;
  const freezeUsage = getMonthlyFreezeUsage(todayKey, protection);
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const todayProt = getDateProtection(todayKey, protection);
  const yesterdayProt = getDateProtection(yesterdayKey, protection);

  const handleFreeze = (targetKey: string, label: string) => {
    const res = store.activateStreakFreeze(targetKey);
    if (res.ok) {
      setFeedback({ text: `Streak Freeze aktif untuk ${label}. Streak tetap aman!`, tone: 'success' });
    } else {
      setFeedback({ text: res.error ?? 'Gagal mengaktifkan Streak Freeze.', tone: 'error' });
    }
  };

  const handleToggleRest = (dayId: number) => {
    const exists = protection.restWeekdays.includes(dayId);
    if (!exists && protection.restWeekdays.length >= 2) {
      setFeedback({ text: 'Maksimal 2 Hari Istirahat per minggu.', tone: 'error' });
      return;
    }
    setFeedback(null);
    store.toggleRestWeekday(dayId);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={() => {
        setFeedback(null);
        onClose();
      }}
      title="Proteksi Streak"
      subtitle="Jaga streak saat sibuk, sakit, atau hari istirahat"
      testId="streak-protection-sheet"
      footer={
        <view
          className="SecondaryButton"
          bindtap={() => {
            setFeedback(null);
            onClose();
          }}
        >
          <text className="SecondaryButton__text">Tutup</text>
        </view>
      }
    >
      <view className="ProtectionSheetBody">
        {feedback && (
          <view
            className={
              feedback.tone === 'error'
                ? 'ProtectionFeedback ProtectionFeedback--error'
                : 'ProtectionFeedback ProtectionFeedback--success'
            }
          >
            <text
              className={
                feedback.tone === 'error'
                  ? 'ProtectionFeedback__text ProtectionFeedback__text--error'
                  : 'ProtectionFeedback__text ProtectionFeedback__text--success'
              }
            >
              {feedback.text}
            </text>
          </view>
        )}

        {/* Streak Freeze Quota */}
        <view className="ProtectionSection">
          <view className="RowBetween">
            <text className="SectionTitle">Streak Freeze</text>
            <view className="ProtectionQuotaBadge">
              <text className="ProtectionQuotaBadge__text">
                {`${freezeUsage.remaining} / ${freezeUsage.quota} tersisa`}
              </text>
            </view>
          </view>
          <text className="MutedText">
            Lindungi 1 hari tanpa sesi timer live agar streak tidak terputus. Kuota di-reset tiap awal bulan.
          </text>

          <view className="ProtectionActionList">
            <view
              data-testid="freeze-today-btn"
              className={
                todayProt === 'freeze' || freezeUsage.remaining <= 0
                  ? 'ProtectionActionBtn ProtectionActionBtn--disabled'
                  : 'ProtectionActionBtn'
              }
              bindtap={() => {
                if (todayProt === 'freeze') {
                  setFeedback({ text: 'Hari ini sudah dilindungi Streak Freeze.', tone: 'success' });
                  return;
                }
                handleFreeze(todayKey, 'hari ini');
              }}
            >
              <text className="ProtectionActionBtn__title">
                {todayProt === 'freeze'
                  ? 'Hari ini sudah dilindungi'
                  : loggedToday
                    ? 'Cadangkan Freeze Hari Ini'
                    : 'Aktifkan Freeze Hari Ini'}
              </text>
              <text className="ProtectionActionBtn__sub">
                {todayProt === 'rest'
                  ? 'Hari ini juga terjadwal sebagai Hari Istirahat'
                  : todayKey}
              </text>
            </view>

            {!loggedYesterday && yesterdayProt !== 'freeze' && yesterdayProt !== 'rest' && (
              <view
                data-testid="freeze-yesterday-btn"
                className={
                  freezeUsage.remaining <= 0
                    ? 'ProtectionActionBtn ProtectionActionBtn--disabled'
                    : 'ProtectionActionBtn ProtectionActionBtn--yesterday'
                }
                bindtap={() => handleFreeze(yesterdayKey, 'kemarin')}
              >
                <text className="ProtectionActionBtn__title">Pulihkan Streak Kemarin</text>
                <text className="ProtectionActionBtn__sub">{`${yesterdayKey} • belum ada sesi live`}</text>
              </view>
            )}
          </view>
        </view>

        {/* Rest Days */}
        <view className="ProtectionSection">
          <view className="RowBetween">
            <text className="SectionTitle">Hari Istirahat Mingguan</text>
            <text className="CardInfoMeta">{`${protection.restWeekdays.length} / 2 dipilih`}</text>
          </view>
          <text className="MutedText">
            Pilih maksimal 2 hari per minggu sebagai jadwal istirahat resmi tanpa memutus streak.
          </text>
          <view className="ProtectionWeekdayGrid">
            {WEEKDAY_OPTIONS.map((day) => {
              const active = protection.restWeekdays.includes(day.id);
              return (
                <view
                  key={day.id}
                  data-testid={`rest-weekday-${day.id}`}
                  className={
                    active
                      ? 'ProtectionWeekdayPill ProtectionWeekdayPill--active'
                      : 'ProtectionWeekdayPill'
                  }
                  bindtap={() => handleToggleRest(day.id)}
                >
                  <text
                    className={
                      active
                        ? 'ProtectionWeekdayPill__text ProtectionWeekdayPill__text--active'
                        : 'ProtectionWeekdayPill__text'
                    }
                  >
                    {day.label}
                  </text>
                </view>
              );
            })}
          </view>
        </view>
      </view>
    </BottomSheet>
  );
}
