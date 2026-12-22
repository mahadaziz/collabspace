'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import { Unplug, Zap } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { LAST_ITEM, PARAGRAPH, SEED, createSeed } from './demo-content';
import { createPeer, destroyPeer, linkPeers, peersMatch, type Peer, type PeerLink } from './peers';
import { Typist, type DemoUser } from './typist';

const PRIYA: DemoUser = { name: 'Priya', color: '#3346d3' };
const TOM: DemoUser = { name: 'Tom', color: '#d1235b' };

type Session = { left: Peer; right: Peer; link: PeerLink; typists: [Typist, Typist] };
type Status = 'connected' | 'cut' | 'merged';

export function LiveDemo() {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<Status>('connected');
  const [queued, setQueued] = useState(0);
  const connected = useRef(true);
  const visitorTyped = useRef(false);

  useEffect(() => {
    const seed = createSeed();
    const left = createPeer(seed);
    const right = createPeer(seed);
    const link = linkPeers(left, right, () => setQueued((n) => n + 1));
    const both = [left, right];
    const typists: [Typist, Typist] = [
      new Typist(left, PRIYA, () => (connected.current ? both : [left])),
      new Typist(right, TOM, () => (connected.current ? both : [right])),
    ];
    connected.current = true;
    setSession({ left, right, link, typists });

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      typists[0].type(PARAGRAPH, ' Everyone is free from 4 on Friday.', 1200);
      typists[1].type(LAST_ITEM, 'Someone please bring a projector', 2000);
    }

    return () => {
      typists.forEach((typist) => typist.destroy());
      link.destroy();
      both.forEach(destroyPeer);
    };
  }, []);

  const takeOver = useCallback(() => {
    visitorTyped.current = true;
    session?.typists.forEach((typist) => typist.stop());
  }, [session]);

  const cut = () => {
    if (!session) return;
    const [priya, tom] = session.typists;
    priya.finish();
    tom.finish();
    connected.current = false;
    session.link.disconnect();
    setQueued(0);
    setStatus('cut');
    // Both write in the same spot, which is the case a naive sync gets wrong.
    if (!visitorTyped.current) {
      priya.type(PARAGRAPH, ' Bring a warm jacket.', 500);
      tom.type(PARAGRAPH, ' Trains are booked.', 800);
    }
  };

  const reconnect = () => {
    if (!session) return;
    session.typists.forEach((typist) => typist.finish());
    connected.current = true;
    session.link.connect();
    setStatus(peersMatch(session.left, session.right) ? 'merged' : 'connected');
  };

  const isCut = status === 'cut';

  return (
    <div>
      {/* Joined, the two screens cast one shadow. Cut, each casts its own. */}
      <div
        className={
          'grid rounded-2xl transition-shadow duration-500 md:grid-cols-2 ' +
          (isCut ? '' : 'shadow-lifted')
        }
      >
        <Screen
          key={session ? 'left' : 'left-loading'}
          peer={session?.left}
          user={PRIYA}
          onFocus={takeOver}
          className={
            isCut
              ? 'rounded-2xl shadow-lifted max-md:-translate-y-2 md:-translate-x-3'
              : 'rounded-t-2xl border-b border-line md:rounded-l-2xl md:rounded-tr-none md:border-r md:border-b-0'
          }
        />
        <Screen
          key={session ? 'right' : 'right-loading'}
          peer={session?.right}
          user={TOM}
          onFocus={takeOver}
          className={
            isCut
              ? 'rounded-2xl shadow-lifted max-md:translate-y-2 md:translate-x-3'
              : 'rounded-b-2xl md:rounded-r-2xl md:rounded-bl-none'
          }
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p role="status" className="text-[15px] font-medium">
          {status === 'connected' && 'Connected. Click into either screen and type.'}
          {status === 'cut' &&
            `Connection cut. ${queued} ${queued === 1 ? 'edit' : 'edits'} waiting to sync.`}
          {status === 'merged' && 'Reconnected. Both screens match, and nothing was lost.'}
        </p>
        <button
          type="button"
          onClick={isCut ? reconnect : cut}
          disabled={!session}
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-ink/80 px-4 text-[15px] font-semibold transition-colors hover:bg-ink hover:text-white"
        >
          {isCut ? (
            <Zap className="size-4" aria-hidden />
          ) : (
            <Unplug className="size-4" aria-hidden />
          )}
          {isCut ? 'Reconnect and merge' : 'Cut the connection'}
        </button>
      </div>
    </div>
  );
}

function Screen({
  peer,
  user,
  onFocus,
  className,
}: {
  peer: Peer | undefined;
  user: DemoUser;
  onFocus: () => void;
  className: string;
}) {
  return (
    <section
      aria-label={`${user.name}’s screen`}
      onFocus={onFocus}
      className={`flex min-w-0 flex-col bg-paper transition-[translate,border-radius,box-shadow] duration-500 ease-out ${className}`}
    >
      <header className="flex items-center gap-2.5 px-5 pt-4 text-sm font-semibold sm:px-7">
        <Avatar
          userId={user.name}
          name={user.name}
          color={user.color}
          className="size-6 text-[11px]"
        />
        {user.name}’s screen
      </header>
      <div className="doc prose max-w-none flex-1 px-5 pt-7 pb-7 sm:px-7 md:min-h-[21rem]">
        {peer ? <DemoEditor peer={peer} user={user} /> : <StaticContent />}
      </div>
    </section>
  );
}

function DemoEditor({ peer, user }: { peer: Peer; user: DemoUser }) {
  const editor = useEditor(
    {
      extensions: [
        // A trailing node would be added by both screens, and so appear twice.
        StarterKit.configure({ undoRedo: false, trailingNode: false }),
        Collaboration.configure({ document: peer.doc }),
        CollaborationCaret.configure({ provider: { awareness: peer.awareness }, user }),
      ],
      editorProps: {
        attributes: { 'aria-label': `Document on ${user.name}’s screen`, spellcheck: 'false' },
      },
      immediatelyRender: false,
    },
    [peer, user],
  );

  if (!editor) return <StaticContent />;
  return <EditorContent editor={editor} />;
}

/** What the server renders, and what shows until the editors are ready. */
function StaticContent() {
  return (
    <div>
      <h2 className="mt-0!">{SEED.heading}</h2>
      <p>{SEED.paragraph}</p>
      <ul>
        {SEED.items.map((item) => (
          <li key={item}>
            <p>{item}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
