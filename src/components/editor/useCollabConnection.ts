'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

const SYNC_URL = process.env.NEXT_PUBLIC_SYNC_URL ?? 'ws://localhost:1234';

// Both are defined by scripts/sync-server.mjs.
const CLOSE_CODE_NO_ACCESS = 4001;
const MESSAGE_ACCESS_CHANGED = 100;

export type CollabConnection = { ydoc: Y.Doc; provider: WebsocketProvider };

/**
 * Opens the document's WebSocket after mount and closes it on unmount. Creating
 * the provider during render would also open one from the server on every SSR.
 */
export function useCollabConnection(docId: string, token: string) {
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
  }, [docId, token]);

  /** Asks the sync server to disconnect anyone who no longer has access. */
  const announceAccessChange = useCallback(() => {
    if (connection?.provider.wsconnected) {
      connection.provider.ws?.send(Uint8Array.of(MESSAGE_ACCESS_CHANGED));
    }
  }, [connection]);

  /** Asks before leaving for another page while edits here would be lost. */
  const confirmLeaving = useCallback(
    () =>
      !hasUnsentEdits.current ||
      window.confirm(
        'Your latest edits haven’t been saved yet because the connection dropped. They will be lost if you leave now. Leave anyway?',
      ),
    [],
  );

  return { connection, accessLost, announceAccessChange, confirmLeaving };
}
