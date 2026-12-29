export interface OptionChipItem<T extends string = string> {
  id: T;
  label: string;
  testId?: string;
}

export interface OptionChipsProps<T extends string = string> {
  options: readonly OptionChipItem<T>[];
  /** Single-select mode */
  value?: T | null;
  onChange?: (id: T) => void;
  /** Multi-select mode */
  selectedValues?: readonly T[];
  onToggle?: (id: T) => void;
  variant?: 'chip' | 'filter';
}

export function OptionChips<T extends string = string>({
  options,
  value,
  onChange,
  selectedValues,
  onToggle,
  variant = 'chip',
}: OptionChipsProps<T>) {
  const isFilter = variant === 'filter';
  const wrapClass = isFilter ? 'CatalogFilterBar' : 'ChipGrid';
  const baseClass = isFilter ? 'CatalogFilterChip' : 'Chip';
  const activeClass = isFilter ? 'CatalogFilterChip--active' : 'Chip--active';
  const textBase = isFilter ? 'CatalogFilterChip__text' : 'Chip__text';
  const textActive = isFilter ? 'CatalogFilterChip__text--active' : 'Chip__text--active';

  return (
    <view className={wrapClass}>
      {options.map((opt) => {
        const active = selectedValues
          ? selectedValues.includes(opt.id)
          : value === opt.id;
        return (
          <view
            key={opt.id}
            data-testid={opt.testId}
            className={active ? `${baseClass} ${activeClass}` : baseClass}
            bindtap={() => {
              if (onToggle) {
                onToggle(opt.id);
              } else if (onChange) {
                onChange(opt.id);
              }
            }}
          >
            <text className={active ? `${textBase} ${textActive}` : textBase}>
              {opt.label}
            </text>
          </view>
        );
      })}
    </view>
  );
}
