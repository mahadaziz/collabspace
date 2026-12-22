'use client';

import { useEffect, useState } from 'react';
import type { Awareness } from 'y-protocols/awareness';
import { Avatar } from '@/components/ui/Avatar';

type RemoteUser = { id: string; name: string; color: string };

type AwarenessUser = { id?: string; name?: string; color?: string };

const MAX_AVATARS = 4;

export function Presence({
  awareness,
  self,
}: {
  awareness: Awareness | undefined;
  self: RemoteUser;
}) {
  const [others, setOthers] = useState<RemoteUser[]>([]);

  useEffect(() => {
    if (!awareness) return;
    const update = () => {
      const seen = new Map<string, RemoteUser>();
      for (const [, state] of awareness.getStates()) {
        const u = (state as { user?: AwarenessUser } | undefined)?.user;
        if (!u?.id || !u.name || !u.color) continue;
        if (u.id === self.id) continue;
        if (!seen.has(u.id)) {
          seen.set(u.id, { id: u.id, name: u.name, color: u.color });
        }
      }
      setOthers([...seen.values()]);
    };
    update();
    awareness.on('change', update);
    return () => awareness.off('change', update);
  }, [awareness, self.id]);

  const hidden = others.length - MAX_AVATARS;

  return (
    <ul aria-label="In this document" className="flex -space-x-1">
      {others.slice(0, MAX_AVATARS).map((user) => (
        <li key={user.id} title={user.name}>
          <span className="sr-only">{user.name}</span>
          <Avatar
            userId={user.id}
            name={user.name}
            color={user.color}
            className="size-8 text-xs ring-2 ring-paper"
          />
        </li>
      ))}
      {hidden > 0 && (
        <li className="flex size-8 items-center justify-center rounded-full bg-line text-xs font-semibold ring-2 ring-paper">
          +{hidden}
        </li>
      )}
      <li title={`${self.name} (you)`}>
        <span className="sr-only">{self.name} (you)</span>
        <Avatar
          userId={self.id}
          name={self.name}
          color={self.color}
          className="size-8 text-xs ring-2 ring-paper"
        />
      </li>
    </ul>
  );
}
