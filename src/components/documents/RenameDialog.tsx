'use client';

import type { FormEvent } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { MAX_TITLE_LENGTH, cleanTitle } from '@/lib/document-title';
import { useDocumentChange } from './useDocumentChange';

type RenameDialogProps = {
  docId: string;
  title: string;
  open: boolean;
  onClose: () => void;
  onRenamed?: () => void;
};

export function RenameDialog({ open, ...form }: RenameDialogProps) {
  return (
    <Dialog open={open} onClose={form.onClose} label="Rename document">
      <RenameForm {...form} />
    </Dialog>
  );
}

function RenameForm({ docId, title, onClose, onRenamed }: Omit<RenameDialogProps, 'open'>) {
  const { pending, failed, change } = useDocumentChange(docId, () => {
    onClose();
    onRenamed?.();
  });

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newTitle = cleanTitle(new FormData(event.currentTarget).get('title'));
    if (!newTitle || newTitle === title) onClose();
    else change({ method: 'PATCH', title: newTitle });
  }

  return (
    <form onSubmit={save}>
      <h2 className="text-xl font-bold tracking-tight">Rename document</h2>
      <input
        type="text"
        name="title"
        defaultValue={title}
        aria-label="Document name"
        required
        maxLength={MAX_TITLE_LENGTH}
        autoComplete="off"
        onFocus={(e) => e.currentTarget.select()}
        className="mt-4 h-12 w-full rounded-lg border border-line bg-paper px-4"
      />
      <p role="status" className="text-sm leading-relaxed not-empty:mt-3">
        {failed && 'That didn’t work. Check your connection and try again.'}
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-11 cursor-pointer rounded-lg px-4 font-semibold transition-colors hover:bg-desk"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="h-11 cursor-pointer rounded-lg bg-ink px-5 font-semibold text-white transition-colors hover:bg-black disabled:cursor-default"
        >
          {pending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}
