'use client';

import { Dialog } from '@/components/ui/Dialog';
import { useDocumentChange } from './useDocumentChange';

type DeleteDialogProps = {
  docId: string;
  title: string;
  /** Whether anyone besides the owner has access. */
  shared: boolean;
  open: boolean;
  onClose: () => void;
};

export function DeleteDialog({ open, ...confirmation }: DeleteDialogProps) {
  return (
    <Dialog open={open} onClose={confirmation.onClose} label="Delete document">
      <Confirmation {...confirmation} />
    </Dialog>
  );
}

function Confirmation({ docId, title, shared, onClose }: Omit<DeleteDialogProps, 'open'>) {
  const { pending, failed, change } = useDocumentChange(docId, onClose);

  return (
    <>
      <h2 className="text-xl font-bold tracking-tight wrap-break-word">Delete “{title}”?</h2>
      <p className="mt-2 leading-relaxed text-balance text-muted">
        {shared && 'Everyone you shared it with will lose it too. '}
        This can’t be undone.
      </p>
      <p role="status" className="text-sm leading-relaxed not-empty:mt-3">
        {failed && 'That didn’t work. Check your connection and try again.'}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-11 cursor-pointer rounded-lg px-4 font-semibold transition-colors hover:bg-desk"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => change({ method: 'DELETE' })}
          className="h-11 cursor-pointer rounded-lg bg-caret-rose px-5 font-semibold text-white transition-colors hover:bg-[#b01a4a] disabled:cursor-default"
        >
          {pending ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </>
  );
}
