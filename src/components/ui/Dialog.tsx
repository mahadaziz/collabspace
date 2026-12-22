'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

type DialogProps = {
  open: boolean;
  onClose: () => void;
  /** What screen readers announce when it opens. */
  label: string;
  /** Only mounted while the dialog is open, so it starts fresh each time. */
  children: ReactNode;
};

export function Dialog({ open, onClose, label, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useLayoutEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onClose={onClose}
      // The dialog has no padding of its own, so its own area is the backdrop.
      // Selecting text can end out there, so the press has to start there too.
      onPointerDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedBackdrop.current && e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl bg-paper text-ink shadow-sheet backdrop:bg-ink/45"
    >
      {open && <div className="p-6 sm:p-7">{children}</div>}
    </dialog>
  );
}
