import { DAILY_GOAL_OPTIONS } from '../constants/immersion';
import { formatDuration } from '../services/analytics';

interface OnboardingDialogsProps {
  step: 'welcome' | 'goal';
  userName: string;
  dailyGoalMinutes: number;
  onChangeName: (name: string) => void;
  onSelectGoal: (minutes: number) => void;
  onNextToGoal: () => void;
  onFinish: () => void;
}

const GOAL_LABELS: Record<number, string> = {
  30: 'Santai • Cocok untuk pemula',
  60: 'Rekomendasi • Konsisten setiap hari',
  90: 'Fokus • Progres lebih cepat',
  120: 'Intensif • Target imersi penuh',
};

export function OnboardingDialogs({
  step,
  userName,
  dailyGoalMinutes,
  onChangeName,
  onSelectGoal,
  onNextToGoal,
  onFinish,
}: OnboardingDialogsProps) {
  return (
    <view className="ModalBackdrop ModalBackdrop--center">
      {step === 'welcome' ? (
        <view className="OnboardingDialog">
          <text className="SectionTitle">Selamat Datang di KotoLog!</text>
          <text className="MutedText">
            Bangun kebiasaan imersi bahasamu setiap hari dengan Live Timer, Quick Log, analitik habit, dan gelar RPG.
          </text>
          <view className="OnboardingField">
            <text className="CardLabel">Nama Panggilan</text>
            <input
              className="TextInput"
              default-value={userName}
              placeholder="Nama panggilanmu"
              maxlength={24}
              bindinput={(e) => onChangeName(e.detail.value)}
            />
          </view>
          <view className="PrimaryButton ProfileActionBtn" bindtap={onNextToGoal}>
            <text className="PrimaryButton__text">Lanjut</text>
          </view>
        </view>
      ) : (
        <view className="OnboardingDialog">
          <text className="SectionTitle">Atur Target Harian</text>
          <text className="MutedText">
            Pilih target durasi imersi harianmu. Kamu bisa mengubahnya kapan saja di halaman Profil.
          </text>
          <view className="SoftList">
            {DAILY_GOAL_OPTIONS.map((goal) => {
              const selected = dailyGoalMinutes === goal;
              return (
                <view
                  key={goal}
                  className={selected ? 'SoftList__item SoftList__item--active' : 'SoftList__item'}
                  bindtap={() => onSelectGoal(goal)}
                >
                  <text
                    className="SoftList__text"
                    style={selected ? { color: '#38bdf8' } : undefined}
                  >
                    {formatDuration(goal)}
                  </text>
                  <text className="MutedText">{GOAL_LABELS[goal] ?? ''}</text>
                </view>
              );
            })}
          </view>
          <view className="PrimaryButton ProfileActionBtn" bindtap={onFinish}>
            <text className="PrimaryButton__text">Mulai Imersi</text>
          </view>
        </view>
      )}
    </view>
  );
}
