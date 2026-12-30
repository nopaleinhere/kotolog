import '@testing-library/jest-dom';
import { fireEvent, render } from '@lynx-js/react/testing-library';
import { describe, expect, it, rstest } from '@rstest/core';

import {
  AppButton,
  AppCard,
  BottomSheet,
  ConfirmDialog,
  FormField,
  FormScreen,
  HorizontalIndicator,
  IconButton,
  OptionChips,
  ToggleSwitch,
} from '../shared/components';

describe('Global UI Primitives', () => {
  it('renders AppButton variants and fires onPress unless disabled', () => {
    const onPress = rstest.fn();
    const { getByTestId, rerender } = render(
      <AppButton label="Simpan" testId="btn" onPress={onPress} />,
    );
    fireEvent.tap(getByTestId('btn'));
    expect(onPress).toHaveBeenCalledTimes(1);

    rerender(<AppButton label="Simpan" testId="btn" disabled onPress={onPress} />);
    fireEvent.tap(getByTestId('btn'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('toggles ToggleSwitch and IconButton cleanly', () => {
    const onToggle = rstest.fn();
    const onIcon = rstest.fn();
    const { getByTestId } = render(
      <AppCard title="Pengaturan" variant="card">
        <ToggleSwitch
          label="Auto Audio"
          checked={false}
          testId="switch"
          onChange={onToggle}
        />
        <IconButton icon="trash" testId="icon-btn" onPress={onIcon} />
      </AppCard>,
    );
    fireEvent.tap(getByTestId('switch'));
    expect(onToggle).toHaveBeenCalledWith(true);

    fireEvent.tap(getByTestId('icon-btn'));
    expect(onIcon).toHaveBeenCalledTimes(1);
  });

  it('supports OptionChips single-select, FormField, and HorizontalIndicator segments', () => {
    const onSelect = rstest.fn();
    const onInput = rstest.fn();
    const { getByTestId, getByText } = render(
      <view>
        <OptionChips
          options={[
            { id: 'a', label: 'Opsi A', testId: 'chip-a' },
            { id: 'b', label: 'Opsi B', testId: 'chip-b' },
          ]}
          value="a"
          onChange={onSelect}
        />
        <FormField
          label="Judul"
          defaultValue=""
          error="Wajib diisi"
          testId="field"
          onInput={onInput}
        />
        <HorizontalIndicator
          segments={[
            { percent: 60, color: '#38BDF8' },
            { percent: 40, color: '#818CF8' },
          ]}
        />
      </view>,
    );
    fireEvent.tap(getByTestId('chip-b'));
    expect(onSelect).toHaveBeenCalledWith('b');
    expect(getByText('Wajib diisi')).toBeInTheDocument();
  });

  it('does not dismiss BottomSheet or ConfirmDialog when tapping outside backdrop', () => {
    const onSheetClose = rstest.fn();
    const onDialogCancel = rstest.fn();
    const onDialogConfirm = rstest.fn();

    const { getByTestId } = render(
      <view>
        <BottomSheet
          visible
          title="Lembar Uji"
          testId="guard-sheet"
          closeTestId="guard-sheet-close"
          onClose={onSheetClose}
        >
          <text>Isi sheet</text>
        </BottomSheet>
        <ConfirmDialog
          visible
          title="Hapus Item"
          description="Yakin?"
          testId="guard-dialog"
          cancelTestId="guard-dialog-cancel"
          confirmTestId="guard-dialog-confirm"
          onCancel={onDialogCancel}
          onConfirm={onDialogConfirm}
        />
      </view>,
    );

    // Tapping sheet/dialog backdrop must NOT dismiss
    const sheetParent = getByTestId('guard-sheet').parentElement;
    if (sheetParent) {
      fireEvent.tap(sheetParent);
      const dismissArea = sheetParent.querySelector('.BottomSheetDismissArea');
      if (dismissArea) fireEvent.tap(dismissArea);
    }
    expect(onSheetClose).not.toHaveBeenCalled();

    const dialogParent = getByTestId('guard-dialog').parentElement;
    if (dialogParent) fireEvent.tap(dialogParent);
    expect(onDialogCancel).not.toHaveBeenCalled();

    // Explicit close/cancel buttons MUST still dismiss
    fireEvent.tap(getByTestId('guard-sheet-close'));
    expect(onSheetClose).toHaveBeenCalledTimes(1);

    fireEvent.tap(getByTestId('guard-dialog-cancel'));
    expect(onDialogCancel).toHaveBeenCalledTimes(1);
  });

  it('renders FormScreen, calls onClose from back button, and hides when hidden prop is true', () => {
    const onClose = rstest.fn();
    const { getByTestId, rerender } = render(
      <FormScreen
        visible
        title="Form Uji"
        subtitle="Subjudul"
        testId="test-form-screen"
        backTestId="test-form-back"
        onClose={onClose}
      >
        <text>Isi form</text>
      </FormScreen>,
    );

    expect(getByTestId('test-form-screen')).toBeInTheDocument();
    fireEvent.tap(getByTestId('test-form-back'));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <FormScreen
        visible
        hidden
        title="Form Uji"
        testId="test-form-screen"
        backTestId="test-form-back"
        onClose={onClose}
      >
        <text>Isi form</text>
      </FormScreen>,
    );
    expect(getByTestId('test-form-screen').className).toContain('FormScreenOverlay--hidden');
  });
});
