'use client';

import { useCallback, useEffect, useState } from 'react';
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

  useEffect(() => {
    const ydoc = new Y.Doc();
    const provider = new WebsocketProvider(SYNC_URL, docId, ydoc, { params: { token } });
    provider.on('connection-close', (event) => {
      if (event?.code !== CLOSE_CODE_NO_ACCESS) return;
      // Without this the provider would keep trying to reconnect.
      provider.disconnect();
      setAccessLost(true);
    });
    setConnection({ ydoc, provider });
    return () => {
      setConnection(null);
      setAccessLost(false);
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

  return { connection, accessLost, announceAccessChange };
}
