import { Dropdown } from './Dropdown';

export interface SelectOption {
  value: string;
  label: string;
}

/** A select whose list scrolls and opens upward near the bottom of the window (native lists can't). */
export function Select({
  value,
  options,
  onChange,
  ariaLabel,
  disabled,
  inline,
}: {
  value: string;
  options: SelectOption[];
  onChange(value: string): void;
  ariaLabel: string;
  disabled?: boolean;
  inline?: boolean;
}) {
  const current = options.find((o) => o.value === value);
  return (
    <Dropdown
      className={`select ${inline ? 'inline' : ''}`}
      ariaLabel={ariaLabel}
      disabled={disabled}
      matchWidth
      label={
        <>
          <span>{current?.label ?? ''}</span>
          <span className="caret">▾</span>
        </>
      }
    >
      {(close) =>
        options.map((o) => (
          <button
            key={o.value}
            className={o.value === value ? 'on' : ''}
            onClick={() => {
              close();
              onChange(o.value);
            }}
          >
            {o.label}
          </button>
        ))
      }
    </Dropdown>
  );
}
