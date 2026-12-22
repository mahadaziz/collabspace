import type { ReactNode } from 'react';

/** The two channels between browsers: the document (saved) and awareness (not). */
export function DataFlow() {
  return (
    <figure>
      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(3rem,0.5fr)_minmax(0,1.1fr)_minmax(3rem,0.5fr)_minmax(0,1fr)]">
        <Node title="Your browser">Tiptap editor on a local Yjs document</Node>
        <Wires />
        <Node title="Sync server" highlighted>
          Node.js, holds the open document in memory
        </Node>
        {/* Stacked, the wires to everyone else run past Postgres instead of through it. */}
        <div className="flex md:hidden">
          <div className="flex-1 pb-8">
            <Snapshot />
          </div>
          <Wires className="h-auto! w-24! shrink-0 justify-center! gap-5" />
        </div>
        <Wires className="max-md:hidden" />
        <Node title="Everyone else">The same document, merged in their browser</Node>

        <div className="col-start-3 max-md:hidden">
          <Snapshot />
        </div>
      </div>
      <figcaption className="mt-10 grid gap-x-12 gap-y-5 md:grid-cols-2">
        <Channel line="border-solid border-caret-blue" title="Document text">
          Every edit becomes a small Yjs update. The server applies it, passes it on, and saves the
          result once typing stops, never on each keystroke.
        </Channel>
        <Channel line="border-dashed border-caret-rose" title="Cursors and names">
          These use the same WebSocket but a separate message type. They are never written to the
          database, and disappear when you close the tab.
        </Channel>
      </figcaption>
    </figure>
  );
}

function Node({
  title,
  highlighted = false,
  children,
}: {
  title: string;
  highlighted?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={
        'flex h-full flex-col justify-center rounded-xl px-5 py-5 ' +
        (highlighted ? 'bg-marker' : 'bg-desk')
      }
    >
      <p className="text-lg font-bold tracking-tight">{title}</p>
      <p className={'mt-1 text-[15px] ' + (highlighted ? 'text-marker-ink' : 'text-muted')}>
        {children}
      </p>
    </div>
  );
}

function Snapshot() {
  return (
    <>
      <div aria-hidden className="mx-auto h-8 w-0.5 bg-caret-blue md:h-10" />
      <div>
        <Node title="Postgres">A snapshot after 10 seconds without edits</Node>
      </div>
    </>
  );
}

function Wires({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`mx-auto flex h-10 w-6 justify-between md:h-6 md:w-full md:flex-col md:self-center ${className}`}
    >
      <span className="border-l-2 border-caret-blue md:border-t-2 md:border-l-0" />
      <span className="border-l-2 border-dashed border-caret-rose md:border-t-2 md:border-l-0" />
    </div>
  );
}

function Channel({ line, title, children }: { line: string; title: string; children: ReactNode }) {
  return (
    <div>
      <p className="flex items-center gap-3 font-semibold">
        <span aria-hidden className={`w-8 border-t-2 ${line}`} />
        {title}
      </p>
      <p className="mt-1.5 max-w-prose text-muted">{children}</p>
    </div>
  );
}
