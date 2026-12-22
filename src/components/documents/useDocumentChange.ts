'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

type Change = { method: 'PATCH'; title: string } | { method: 'DELETE' };

/** Renames or deletes a document, then updates the page. */
export function useDocumentChange(docId: string, onDone: () => void) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function change({ method, ...body }: Change) {
    setFailed(false);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/documents/${docId}`, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        // It may already have been deleted from another tab.
        const alreadyDeleted = method === 'DELETE' && res.status === 404;
        if (!res.ok && !alreadyDeleted) throw new Error(`${method} failed with ${res.status}`);
      } catch (err) {
        console.error(err);
        setFailed(true);
        return;
      }
      // One transition, so the dialog closes at the moment the page shows the change.
      startTransition(() => {
        router.refresh();
        onDone();
      });
    });
  }

  return { pending, failed, change };
}
