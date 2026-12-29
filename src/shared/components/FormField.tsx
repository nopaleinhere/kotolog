export interface FormFieldProps {
  label?: string;
  hint?: string;
  error?: string;
  defaultValue?: string;
  inputKey?: string | number;
  placeholder?: string;
  type?: 'text' | 'digit' | 'password';
  maxLength?: number;
  clearable?: boolean;
  onInput: (value: string) => void;
  onClear?: () => void;
  inputClassName?: string;
  testId?: string;
}

export function FormField({
  label,
  hint,
  error,
  defaultValue = '',
  inputKey,
  placeholder,
  type = 'text',
  maxLength,
  clearable = false,
  onInput,
  onClear,
  inputClassName,
  testId,
}: FormFieldProps) {
  const showClear = clearable && defaultValue.length > 0 && Boolean(onClear);
  const resolvedInputClass = [
    showClear ? 'InputWithSuffix__input' : 'TextInput',
    error ? 'TextInput--error' : '',
    inputClassName ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const inputElement = (
    <input
      key={inputKey}
      data-testid={testId}
      className={resolvedInputClass}
      type={type}
      placeholder={placeholder}
      maxlength={maxLength}
      default-value={defaultValue}
      bindinput={(e: { detail: { value: string } }) => onInput(e.detail.value)}
    />
  );

  return (
    <view className="ChallengeFormSection">
      {label && <text className="CardLabel">{label}</text>}
      {showClear ? (
        <view className="InputWithSuffix CatalogSearchWrap">
          {inputElement}
          <view className="CatalogSearchClearBtn" bindtap={onClear}>
            <text className="CatalogSearchClearBtn__text">✕</text>
          </view>
        </view>
      ) : (
        inputElement
      )}
      {hint && !error && <text className="MutedText">{hint}</text>}
      {error && <text className="FieldErrorText">{error}</text>}
    </view>
  );
}
