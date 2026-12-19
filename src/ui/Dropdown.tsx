import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Button with a popup that closes on outside click, Escape, or after choosing an item. */
export function Dropdown({
  label,
  children,
  align = 'left',
  className = '',
  disabled = false,
  ariaLabel,
}: {
  label: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ up: boolean; maxHeight: number }>({ up: false, maxHeight: 0 });

  // Opens on the side with more room and scrolls when the list is taller than that room.
  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const up = below < 240 && above > below;
    setFit({ up, maxHeight: Math.max(120, up ? above : below) });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={`dropdown ${className}`} ref={ref}>
      <button
        className={open ? 'open' : ''}
        aria-haspopup="menu"
        aria-label={ariaLabel}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen(!open)}
      >
        {label}
      </button>
      {open && (
        <div
          className={`dropdown-pop ${align} ${fit.up ? 'up' : ''}`}
          style={fit.maxHeight ? { maxHeight: fit.maxHeight } : undefined}
          role="menu"
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
