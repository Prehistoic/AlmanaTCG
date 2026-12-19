import { useEffect, useRef, useState, type ReactNode } from 'react';
import { create } from 'zustand';

/** Generic modal shell: overlay, Escape to cancel, click outside to cancel. */
export function Modal({
  title,
  onClose,
  children,
  width = 420,
}: {
  title: string;
  onClose(): void;
  children: ReactNode;
  width?: number;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={{ width }}>
        <h3 className="modal-title">{title}</h3>
        {children}
      </div>
    </div>
  );
}

interface Request {
  kind: 'prompt' | 'confirm' | 'alert';
  title: string;
  message?: string;
  label?: string;
  placeholder?: string;
  defaultValue?: string;
  confirmLabel?: string;
  danger?: boolean;
  resolve(value: string | boolean | null | void): void;
}

const useDialogs = create<{ current: Request | null; set(r: Request | null): void }>((set) => ({
  current: null,
  set: (current) => set({ current }),
}));

type Opts = Omit<Request, 'kind' | 'resolve'>;
const open = <T,>(kind: Request['kind'], opts: Opts) =>
  new Promise<T>((resolve) =>
    useDialogs.getState().set({ ...opts, kind, resolve: resolve as Request['resolve'] }),
  );

/** Imperative replacements for window.prompt / confirm / alert, rendered by <DialogHost />. */
export const dialogs = {
  prompt: (opts: Opts) => open<string | null>('prompt', opts),
  confirm: (opts: Opts) => open<boolean>('confirm', opts),
  alert: (opts: Opts) => open<void>('alert', opts),
};

/** Asks to confirm a destructive action (the confirm button is red). */
export const confirmDanger = (
  title: string,
  message: string,
  confirmLabel: string,
): Promise<boolean> => dialogs.confirm({ title, message, confirmLabel, danger: true });

/** Asks to confirm a destructive deletion. */
export const confirmDelete = (title: string, message: string): Promise<boolean> =>
  confirmDanger(title, message, 'Delete');

export function DialogHost() {
  const current = useDialogs((s) => s.current);
  if (!current) return null;
  return <DialogBody key={current.title + current.message} req={current} />;
}

function DialogBody({ req }: { req: Request }) {
  const [value, setValue] = useState(req.defaultValue ?? '');
  const inputRef = useRef<HTMLInputElement>(null);
  const close = (result: string | boolean | null | void) => {
    useDialogs.getState().set(null);
    req.resolve(result);
  };
  const cancelValue = req.kind === 'prompt' ? null : req.kind === 'confirm' ? false : undefined;
  const ok = () =>
    close(req.kind === 'prompt' ? value.trim() || null : req.kind === 'confirm' ? true : undefined);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  return (
    <Modal title={req.title} onClose={() => close(cancelValue)}>
      {req.message && <p className="modal-message">{req.message}</p>}
      {req.kind === 'prompt' && (
        <label className="field" style={{ marginTop: 4 }}>
          {req.label && <span>{req.label}</span>}
          <input
            ref={inputRef}
            value={value}
            placeholder={req.placeholder}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && ok()}
          />
        </label>
      )}
      <div className="modal-actions">
        {req.kind !== 'alert' && <button onClick={() => close(cancelValue)}>Cancel</button>}
        <button
          className={req.danger ? 'danger-fill' : 'primary'}
          autoFocus={req.kind !== 'prompt'}
          disabled={req.kind === 'prompt' && !value.trim()}
          onClick={ok}
        >
          {req.confirmLabel ??
            (req.kind === 'alert' ? 'OK' : req.kind === 'prompt' ? 'Create' : 'Confirm')}
        </button>
      </div>
    </Modal>
  );
}
