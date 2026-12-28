import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';

/** Controls inside an openable block that keep their own behaviour. */
const OWN_CONTROLS = 'button, a, select, input, textarea, label, [role="menu"]';

/**
 * A block that calls `onOpen` when clicked, or when focused and Enter or Space is pressed. Clicks
 * and keys that come from a control inside it (edit, delete, drop-downs...) do not open it.
 */
export function Openable({
  onOpen,
  children,
  ...rest
}: {
  onOpen: () => void;
  children: ReactNode;
  className?: string;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  'aria-label'?: string;
}) {
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const fromControl = e.target instanceof Element && e.target.closest(OWN_CONTROLS) !== null;
    if (!fromControl) onOpen();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    onOpen();
  };
  return (
    <div role="button" tabIndex={0} onClick={onClick} onKeyDown={onKeyDown} {...rest}>
      {children}
    </div>
  );
}
