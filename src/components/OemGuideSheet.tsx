import { useState } from '@lynx-js/react';

import {
  getNativeDeviceInfo,
  openSystemOemBackgroundSettings,
} from '../hooks/useAndroidBackHandler';
import {
  detectOemRomFamily,
  formatDetectedDeviceName,
  OEM_ROM_GUIDE_MAP,
  OEM_ROM_GUIDES,
  type OemRomFamily,
} from '../services/oemGuide';

interface OemGuideSheetProps {
  open: boolean;
  notificationGranted: boolean;
  batteryExempt: boolean;
  overlayGranted: boolean;
  onClose: () => void;
}

export function OemGuideSheet({
  open,
  notificationGranted,
  batteryExempt,
  overlayGranted,
  onClose,
}: OemGuideSheetProps) {
  const [deviceInfo] = useState(() => getNativeDeviceInfo());
  const detectedFamily = detectOemRomFamily(deviceInfo);
  const [selectedFamily, setSelectedFamily] = useState<OemRomFamily>(detectedFamily);

  if (!open) return null;

  const activeGuide = OEM_ROM_GUIDE_MAP[selectedFamily];
  const deviceLabel = formatDetectedDeviceName(deviceInfo);
  const coreReadyCount = (notificationGranted ? 1 : 0) + (batteryExempt ? 1 : 0);

  return (
    <view className="ModalBackdrop ModalBackdrop--sheet ModalBackdrop--enter">
      <view className="BottomSheetDismissArea" bindtap={onClose} />
      <view className="EditLogSheet ModalSheet--enter" catchtap={() => {}}>
        <view className="BottomSheetHandle" />

        <view className="EditLogHeader">
          <view className="EditLogHeader__left">
            <view
              className="EditLogHeader__dot"
              style={{ backgroundColor: coreReadyCount === 2 ? '#34d399' : '#f59e0b' }}
            />
            <view className="EditLogHeader__titles">
              <text className="SectionTitle">Diagnostik & Whitelist ROM</text>
              <text className="MutedText">
                {`${deviceLabel} • ${OEM_ROM_GUIDE_MAP[detectedFamily].shortLabel}`}
              </text>
            </view>
          </view>
          <view data-testid="oem-guide-close-btn" className="ModalCloseBtn" bindtap={onClose}>
            <text className="ModalCloseBtn__text">Tutup</text>
          </view>
        </view>

        <scroll-view scroll-orientation="vertical" className="FilterBottomSheet__scroll">
          <view className="EditLogSheet__content">
            {/* Card 1: Status Diagnostik Izin Sistem */}
            <view className="EditLogCard">
              <view className="RowBetween">
                <text className="CardLabel">Status Izin Latar Belakang</text>
                <view
                  className={
                    coreReadyCount === 2
                      ? 'OemStatusPill OemStatusPill--ok'
                      : 'OemStatusPill OemStatusPill--warn'
                  }
                >
                  <text
                    className={
                      coreReadyCount === 2
                        ? 'OemStatusPill__text OemStatusPill__text--ok'
                        : 'OemStatusPill__text OemStatusPill__text--warn'
                    }
                  >
                    {coreReadyCount === 2 ? 'Izin Inti Siap' : `${coreReadyCount}/2 Izin Inti`}
                  </text>
                </view>
              </view>

              <view className="OemDiagList">
                <view className="OemDiagRow">
                  <text className="OemDiagRow__label">Notifikasi Foreground Timer</text>
                  <text
                    className={
                      notificationGranted ? 'OemDiagBadge OemDiagBadge--ok' : 'OemDiagBadge OemDiagBadge--warn'
                    }
                  >
                    {notificationGranted ? 'Aktif' : 'Belum Aktif'}
                  </text>
                </view>
                <view className="EditLogDivider" />
                <view className="OemDiagRow">
                  <text className="OemDiagRow__label">Bebas Pembatasan Baterai</text>
                  <text
                    className={
                      batteryExempt ? 'OemDiagBadge OemDiagBadge--ok' : 'OemDiagBadge OemDiagBadge--warn'
                    }
                  >
                    {batteryExempt ? 'Aktif' : 'Dibatasi'}
                  </text>
                </view>
                <view className="EditLogDivider" />
                <view className="OemDiagRow">
                  <text className="OemDiagRow__label">Kapsul Timer Mengambang</text>
                  <text
                    className={
                      overlayGranted ? 'OemDiagBadge OemDiagBadge--ok' : 'OemDiagBadge OemDiagBadge--muted'
                    }
                  >
                    {overlayGranted ? 'Aktif' : 'Opsional'}
                  </text>
                </view>
              </view>
            </view>

            {/* Card 2: Pilih Panduan ROM OEM */}
            <view className="EditLogCard">
              <text className="CardLabel">Pilih Sistem Operasi (ROM)</text>
              <view className="ChipRow">
                {OEM_ROM_GUIDES.map((guide) => {
                  const active = selectedFamily === guide.id;
                  const isDetected = detectedFamily === guide.id && guide.id !== 'generic';
                  return (
                    <view
                      key={guide.id}
                      data-testid={`oem-tab-${guide.id}`}
                      className={active ? 'Chip Chip--active' : 'Chip'}
                      bindtap={() => setSelectedFamily(guide.id)}
                    >
                      <text className={active ? 'Chip__text Chip__text--active' : 'Chip__text'}>
                        {isDetected ? `${guide.shortLabel} (HP Ini)` : guide.shortLabel}
                      </text>
                    </view>
                  );
                })}
              </view>
            </view>

            {/* Card 3: Langkah-Langkah Whitelist Visual */}
            <view className="EditLogCard">
              <view className="OemGuideIntro">
                <text className="OemGuideIntro__title">{activeGuide.romName}</text>
                <text className="MutedText">{activeGuide.summary}</text>
              </view>

              <view className="OemStepsList">
                {activeGuide.steps.map((step, idx) => (
                  <view key={step.title} className="OemStepItem">
                    <view className="OemStepNum">
                      <text className="OemStepNum__text">{`${idx + 1}`}</text>
                    </view>
                    <view className="OemStepBody">
                      <text className="OemStepBody__title">{step.title}</text>
                      <text className="OemStepBody__path">{step.path}</text>
                      <text className="OemStepBody__detail">{step.detail}</text>
                    </view>
                  </view>
                ))}
              </view>
            </view>
          </view>
        </scroll-view>

        <view className="EditLogFooter">
          <view className="ButtonRow">
            <view
              data-testid="oem-open-app-details-btn"
              className="SecondaryButton ButtonFlex"
              bindtap={() => openSystemOemBackgroundSettings(true)}
            >
              <text className="SecondaryButton__text">Info Aplikasi</text>
            </view>
            <view
              data-testid="oem-open-autostart-btn"
              className="PrimaryButton ButtonFlex"
              bindtap={() => openSystemOemBackgroundSettings(false)}
            >
              <text className="PrimaryButton__text">Buka Pengaturan ROM</text>
            </view>
          </view>
        </view>
      </view>
    </view>
  );
}
