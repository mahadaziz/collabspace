'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

const SYNC_URL = process.env.NEXT_PUBLIC_SYNC_URL ?? 'ws://localhost:1234';

// All of these are defined by scripts/sync-server.mjs.
const CLOSE_CODE_NO_ACCESS = 4001;
const MESSAGE_ACCESS_CHANGED = 100;
const MESSAGE_RENAMED = 101;

export type CollabConnection = { ydoc: Y.Doc; provider: WebsocketProvider };

/**
 * Opens the document's WebSocket after mount and closes it on unmount. Creating
 * the provider during render would also open one from the server on every SSR.
 */
export function useCollabConnection(docId: string, token: string) {
  const router = useRouter();
  const [connection, setConnection] = useState<CollabConnection | null>(null);
  const [accessLost, setAccessLost] = useState(false);
  // True while this tab holds edits that no server has received.
  const hasUnsentEdits = useRef(false);

  useEffect(() => {
    const ydoc = new Y.Doc();
    const provider = new WebsocketProvider(SYNC_URL, docId, ydoc, { params: { token } });
    provider.on('connection-close', (event) => {
      if (event?.code !== CLOSE_CODE_NO_ACCESS) return;
      // Without this the provider would keep trying to reconnect.
      provider.disconnect();
      hasUnsentEdits.current = false;
      setAccessLost(true);
    });
    // Someone else renamed the document. This fetches the new title and leaves
    // the editor and its connection as they are.
    provider.messageHandlers[MESSAGE_RENAMED] = () => router.refresh();
    ydoc.on('update', (_update: Uint8Array, origin: unknown) => {
      if (origin !== provider && provider.ws?.readyState !== WebSocket.OPEN) {
        hasUnsentEdits.current = true;
      }
    });
    // By the time this fires, the server has been sent everything it was missing.
    provider.on('sync', (synced) => {
      if (synced) hasUnsentEdits.current = false;
    });
    const warnBeforeClosing = (event: BeforeUnloadEvent) => {
      if (hasUnsentEdits.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', warnBeforeClosing);
    setConnection({ ydoc, provider });
    return () => {
      setConnection(null);
      setAccessLost(false);
      hasUnsentEdits.current = false;
      window.removeEventListener('beforeunload', warnBeforeClosing);
      provider.destroy();
      ydoc.destroy();
    };
  }, [docId, token, router]);

  function announce(message: number) {
    if (connection?.provider.wsconnected) connection.provider.ws?.send(Uint8Array.of(message));
  }
  /** Asks the sync server to disconnect anyone who no longer has access. */
  const announceAccessChange = () => announce(MESSAGE_ACCESS_CHANGED);
  /** Has everyone else in the document fetch its new title. */
  const announceRename = () => announce(MESSAGE_RENAMED);

  /** Asks before leaving for another page while edits here would be lost. */
  const confirmLeaving = useCallback(
    () =>
      !hasUnsentEdits.current ||
      window.confirm(
        'Your latest edits haven’t been saved yet because the connection dropped. They will be lost if you leave now. Leave anyway?',
      ),
    [],
  );

  return { connection, accessLost, announceAccessChange, announceRename, confirmLeaving };
}
