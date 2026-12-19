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
            <view className="EditLogCard OemDiagCard">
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
                    {coreReadyCount === 2 ? 'Siap' : `${coreReadyCount}/2 Aktif`}
                  </text>
                </view>
              </view>

              <view className="OemDiagList">
                <view className="OemDiagRow">
                  <view className="OemDiagRow__left">
                    <view
                      className={
                        notificationGranted
                          ? 'OemDiagDot OemDiagDot--ok'
                          : 'OemDiagDot OemDiagDot--warn'
                      }
                    />
                    <text className="OemDiagRow__label">Notifikasi Foreground Timer</text>
                  </view>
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
                  <view className="OemDiagRow__left">
                    <view
                      className={
                        batteryExempt ? 'OemDiagDot OemDiagDot--ok' : 'OemDiagDot OemDiagDot--warn'
                      }
                    />
                    <text className="OemDiagRow__label">Bebas Pembatasan Baterai</text>
                  </view>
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
                  <view className="OemDiagRow__left">
                    <view
                      className={
                        overlayGranted ? 'OemDiagDot OemDiagDot--ok' : 'OemDiagDot OemDiagDot--muted'
                      }
                    />
                    <text className="OemDiagRow__label">Kapsul Timer Mengambang</text>
                  </view>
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

            {/* Card 2: Tab ROM Tanpa Background Chip + Panduan Langkah */}
            <view className="EditLogCard OemGuideCard">
              <text className="CardLabel">Panduan Whitelist per ROM</text>

              <scroll-view scroll-orientation="horizontal" className="OemTabScroll">
                <view className="OemTabBar">
                  {OEM_ROM_GUIDES.map((guide) => {
                    const active = selectedFamily === guide.id;
                    const isDetected = detectedFamily === guide.id && guide.id !== 'generic';
                    const tabLabel =
                      guide.id === 'miui'
                        ? 'HyperOS'
                        : guide.id === 'coloros'
                          ? 'ColorOS'
                          : guide.id === 'vivo'
                            ? 'Vivo'
                            : guide.shortLabel;
                    return (
                      <view
                        key={guide.id}
                        data-testid={`oem-tab-${guide.id}`}
                        className={active ? 'OemTabItem OemTabItem--active' : 'OemTabItem'}
                        bindtap={() => setSelectedFamily(guide.id)}
                      >
                        <view className="OemTabItem__row">
                          <text
                            className={
                              active ? 'OemTabItem__text OemTabItem__text--active' : 'OemTabItem__text'
                            }
                          >
                            {tabLabel}
                          </text>
                          {isDetected && <view className="OemTabItem__dot" />}
                        </view>
                        <view
                          className={
                            active
                              ? 'OemTabItem__indicator OemTabItem__indicator--active'
                              : 'OemTabItem__indicator'
                          }
                        />
                      </view>
                    );
                  })}
                </view>
              </scroll-view>

              <view className="OemTabDivider" />

              <view className="OemGuideIntro">
                <view className="RowBetween">
                  <text className="OemGuideIntro__title">{activeGuide.romName}</text>
                </view>
                <text className="OemGuideIntro__summary">{activeGuide.summary}</text>
              </view>

              <view className="OemStepsList">
                {activeGuide.steps.map((step, idx) => (
                  <view key={step.title} className="OemStepItem">
                    <view className="OemStepNum">
                      <text className="OemStepNum__text">{`${idx + 1}`}</text>
                    </view>
                    <view className="OemStepBody">
                      <text className="OemStepBody__title">{step.title}</text>
                      <view className="OemStepPathBox">
                        <text className="OemStepBody__path">{step.path}</text>
                      </view>
                      <text className="OemStepBody__detail">{step.detail}</text>
                    </view>
                  </view>
                ))}
              </view>
            </view>
          </view>
        </scroll-view>

        <view className="EditLogFooter">
          <view className="OemFooterRow">
            <view
              data-testid="oem-open-app-details-btn"
              className="SecondaryButton OemFooterBtn"
              bindtap={() => openSystemOemBackgroundSettings(true)}
            >
              <text className="SecondaryButton__text OemFooterBtn__text">Info Aplikasi</text>
            </view>
            <view
              data-testid="oem-open-autostart-btn"
              className="PrimaryButton OemFooterBtn"
              bindtap={() => openSystemOemBackgroundSettings(false)}
            >
              <text className="PrimaryButton__text OemFooterBtn__text">Pengaturan ROM</text>
            </view>
          </view>
        </view>
      </view>
    </view>
  );
}
