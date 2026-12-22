'use client';

import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

const SYNC_URL = process.env.NEXT_PUBLIC_SYNC_URL ?? 'ws://localhost:1234';

export type CollabConnection = { ydoc: Y.Doc; provider: WebsocketProvider };

/**
 * Opens the document's WebSocket after mount and closes it on unmount. Creating
 * the provider during render would also open one from the server on every SSR.
 */
export function useCollabConnection(docId: string, token: string): CollabConnection | null {
  const [connection, setConnection] = useState<CollabConnection | null>(null);

  useEffect(() => {
    const ydoc = new Y.Doc();
    const provider = new WebsocketProvider(SYNC_URL, docId, ydoc, { params: { token } });
    setConnection({ ydoc, provider });
    return () => {
      setConnection(null);
      provider.destroy();
      ydoc.destroy();
    };
  }, [docId, token]);

  return connection;
}
