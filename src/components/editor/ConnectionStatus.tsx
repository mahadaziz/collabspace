'use client';

import { useEffect, useState } from 'react';
import type { WebsocketProvider } from 'y-websocket';

type Status = 'connecting' | 'connected' | 'reconnecting';

const LABELS: Record<Status, { text: string; dot: string; detail: string }> = {
  connecting: {
    text: 'Connecting',
    dot: 'bg-marker',
    detail: 'Opening a connection to the sync server',
  },
  connected: {
    text: 'Live',
    dot: 'bg-[#2c7a34]',
    detail: 'Edits are shared as you type',
  },
  reconnecting: {
    text: 'Reconnecting',
    dot: 'bg-caret-rose',
    detail: 'Keep this tab open. Your edits will sync when the connection is back',
  },
};

export function ConnectionStatus({ provider }: { provider: WebsocketProvider | undefined }) {
  const [status, setStatus] = useState<Status>('connecting');

  useEffect(() => {
    if (!provider) return;
    const update = () =>
      setStatus((previous) => {
        if (provider.wsconnected) return 'connected';
        return previous === 'connecting' ? 'connecting' : 'reconnecting';
      });
    update();
    provider.on('status', update);
    return () => provider.off('status', update);
  }, [provider]);

  const { text, dot, detail } = LABELS[status];

  return (
    <p role="status" title={detail} className="flex items-center gap-2 text-sm font-medium">
      <span aria-hidden className={`size-2 rounded-full ${dot}`} />
      <span className="max-sm:sr-only">{text}</span>
    </p>
  );
}
