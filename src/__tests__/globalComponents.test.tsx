import '@testing-library/jest-dom';
import { fireEvent, render } from '@lynx-js/react/testing-library';
import { describe, expect, it, rstest } from '@rstest/core';

import {
  AppButton,
  AppCard,
  FormField,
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
});
