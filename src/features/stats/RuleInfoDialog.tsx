import { useBackDismissable } from '../../shared/hooks/useAndroidBackHandler';

interface RuleInfoButtonProps {
  testId?: string;
  onPress: () => void;
}

export function RuleInfoButton({ testId, onPress }: RuleInfoButtonProps) {
  return (
    <view
      data-testid={testId}
      className="RuleInfoBtn"
      bindtap={onPress}
    >
      <text className="RuleInfoBtn__text">i</text>
    </view>
  );
}

interface RuleInfoDialogProps {
  visible: boolean;
  onClose: () => void;
}

export function RuleInfoDialog({ visible, onClose }: RuleInfoDialogProps) {
  useBackDismissable(visible, onClose);

  if (!visible) return null;

  return (
    <view
      className="RuleInfoOverlay"
      data-testid="rule-info-dialog"
      bindtap={onClose}
    >
      <view className="RuleInfoCard" catchtap={() => {}}>
        <text className="RuleInfoCard__title">Aturan Progres Streak & Gelar</text>
        <text className="RuleInfoCard__body">
          Supaya progres tetap jujur dan akurat, sumber pencatatan dibedakan seperti berikut:
        </text>

        <view className="RuleInfoCard__list">
          <view className="RuleInfoCard__item">
            <view className="RuleInfoCard__dot RuleInfoCard__dot--live" />
            <text className="RuleInfoCard__itemText">
              Live Timer (Stopwatch / Hitung Mundur) dihitung ke Streak Harian, Peta Habit, dan Achievement / Gelar.
            </text>
          </view>
          <view className="RuleInfoCard__item">
            <view className="RuleInfoCard__dot RuleInfoCard__dot--quick" />
            <text className="RuleInfoCard__itemText">
              Catat Cepat (Quick Log) tetap masuk ke total waktu imersi & statistik, tetapi tidak menambah Streak maupun Gelar.
            </text>
          </view>
          <view className="RuleInfoCard__item">
            <view className="RuleInfoCard__dot RuleInfoCard__dot--edit" />
            <text className="RuleInfoCard__itemText">
              Edit Sesi dapat mengubah detail/durasi riwayat, tetapi tidak menaikkan durasi terverifikasi Live Timer.
            </text>
          </view>
        </view>

        <view
          className="PrimaryButton RuleInfoCard__closeBtn"
          data-testid="rule-info-close-btn"
          bindtap={onClose}
        >
          <text className="PrimaryButton__text">Mengerti</text>
        </view>
      </view>
    </view>
  );
}
