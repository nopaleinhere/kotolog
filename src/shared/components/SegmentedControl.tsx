export type SegmentedTone = 'sky' | 'emerald' | 'amber' | 'slate';

export interface SegmentedOption<T extends string = string> {
  id: T;
  label: string;
  tone?: SegmentedTone;
  testId?: string;
}

export interface SegmentedControlProps<T extends string = string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  variant?: 'status' | 'chip' | 'window';
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  variant = 'status',
}: SegmentedControlProps<T>) {
  if (variant === 'window') {
    return (
      <view className="TrendsWindowToggle">
        {options.map((opt) => {
          const active = opt.id === value;
          return (
            <view
              key={opt.id}
              data-testid={opt.testId}
              className={active ? 'TrendsWinBtn TrendsWinBtn--active' : 'TrendsWinBtn'}
              bindtap={() => onChange(opt.id)}
            >
              <text
                className={
                  active
                    ? 'TrendsWinBtn__text TrendsWinBtn__text--active'
                    : 'TrendsWinBtn__text'
                }
              >
                {opt.label}
              </text>
            </view>
          );
        })}
      </view>
    );
  }

  if (variant === 'chip') {
    return (
      <view className="CatalogFilterBar">
        {options.map((opt) => {
          const active = opt.id === value;
          return (
            <view
              key={opt.id}
              data-testid={opt.testId}
              className={active ? 'CatalogFilterChip CatalogFilterChip--active' : 'CatalogFilterChip'}
              bindtap={() => onChange(opt.id)}
            >
              <text
                className={
                  active
                    ? 'CatalogFilterChip__text CatalogFilterChip__text--active'
                    : 'CatalogFilterChip__text'
                }
              >
                {opt.label}
              </text>
            </view>
          );
        })}
      </view>
    );
  }

  return (
    <view className="FormStatusRow">
      {options.map((opt) => {
        const active = opt.id === value;
        const tone = opt.tone ?? 'sky';
        return (
          <view
            key={opt.id}
            data-testid={opt.testId}
            className={active ? `FormStatusPill FormStatusPill--${tone}` : 'FormStatusPill'}
            bindtap={() => onChange(opt.id)}
          >
            <text className="FormStatusPill__text">{opt.label}</text>
          </view>
        );
      })}
    </view>
  );
}
