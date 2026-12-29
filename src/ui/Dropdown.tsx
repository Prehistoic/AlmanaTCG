import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

/**
 * Button with a popup that closes on outside click, Escape, scrolling, or after choosing an item.
 * The popup is drawn on the page body, so no scrolling or clipping ancestor can cut it off.
 */
export function Dropdown({
  label,
  children,
  align = 'left',
  className = '',
  disabled = false,
  ariaLabel,
  matchWidth = false,
}: {
  label: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
  /** The popup is at least as wide as the button, instead of the default minimum width. */
  matchWidth?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>();

  // Opens on the side with more room and scrolls when the list is taller than that room.
  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const up = below < 240 && above > below;
    setPos({
      ...(matchWidth ? { minWidth: rect.width } : {}),
      maxHeight: Math.max(120, up ? above : below),
      ...(up ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
      ...(align === 'right' ? { right: window.innerWidth - rect.right } : { left: rect.left }),
    });
  }, [open, align, matchWidth]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!ref.current?.contains(target) && !popRef.current?.contains(target)) close();
    };
    // The popup is fixed to the window: it would drift from its button if the page moved under it.
    const onScroll = (e: Event) => {
      if (!popRef.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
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
      {open &&
        pos &&
        createPortal(
          <div ref={popRef} className="dropdown-pop" style={pos} role="menu">
            {children(() => setOpen(false))}
          </div>,
          document.body,
        )}
    </div>
  );
}
