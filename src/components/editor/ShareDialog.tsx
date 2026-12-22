'use client';

import { useRef, useState } from 'react';
import { Check, Copy, UserPlus, X } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import type { SharingState } from '@/lib/sharing';

type ShareDialogProps = {
  docId: string;
  title: string;
  /** Called after someone loses access, so that they can be disconnected. */
  onRemoved: () => void;
};

export function ShareDialog({ docId, title, onRemoved }: ShareDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const peopleHeading = useRef<HTMLHeadingElement>(null);
  const [sharing, setSharing] = useState<SharingState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function request(method: 'GET' | 'POST' | 'DELETE', path: string, done = '') {
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch(`/api/documents/${docId}/${path}`, { method });
      if (!res.ok) throw new Error(`${method} ${path} failed with ${res.status}`);
      setSharing((await res.json()) as SharingState);
      setMessage(done);
      return true;
    } catch (err) {
      console.error(err);
      setMessage('That didn’t work. Check your connection and try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  function open() {
    dialog.current?.showModal();
    // Load it each time, because people can join while the document is open.
    void request('GET', 'sharing');
  }

  async function remove(person: SharingState['people'][number]) {
    const linkChanged = sharing?.inviteToken
      ? ' The invite link changed too, so send the new one to anyone who hasn’t joined yet.'
      : '';
    const removed = await request(
      'DELETE',
      `collaborators/${person.id}`,
      `${person.name} can’t open this document any more.${linkChanged}`,
    );
    if (!removed) return;
    onRemoved();
    // The button that had focus is gone.
    peopleHeading.current?.focus();
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label="Share"
        className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-ink px-2.5 text-sm font-semibold text-white transition-colors hover:bg-black sm:px-3.5"
      >
        <UserPlus className="size-4" aria-hidden />
        <span className="max-sm:hidden">Share</span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="share-title"
        // The dialog has no padding of its own, so a click on it is on the backdrop.
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl bg-paper text-ink shadow-sheet backdrop:bg-ink/45"
      >
        <div className="p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <h2
              id="share-title"
              className="min-w-0 text-xl font-bold tracking-tight wrap-break-word"
            >
              Share “{title}”
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
              className="-mt-1.5 -mr-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-desk"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>

          {sharing && (
            <>
              {sharing.inviteToken ? (
                <InviteLink
                  key={sharing.inviteToken}
                  token={sharing.inviteToken}
                  busy={busy}
                  onTurnOff={() =>
                    request(
                      'DELETE',
                      'invite-link',
                      'The link is off. People who already joined can still edit.',
                    )
                  }
                />
              ) : (
                <>
                  <p className="mt-2 leading-relaxed text-muted">
                    Create a link and send it to the people you want to write with. Anyone who has
                    it can edit after signing in with GitHub.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => request('POST', 'invite-link')}
                    className="mt-5 h-11 w-full cursor-pointer rounded-lg bg-marker px-5 font-semibold transition-colors hover:bg-[#f5cb1f] disabled:cursor-default"
                  >
                    Create invite link
                  </button>
                </>
              )}

              <h3
                ref={peopleHeading}
                tabIndex={-1}
                className="mt-7 text-sm font-semibold text-muted outline-none"
              >
                People with access
              </h3>
              <ul className="mt-2 max-h-64 overflow-y-auto">
                {sharing.people.map((person) => (
                  <li key={person.id} className="flex items-center gap-3 py-2">
                    <Avatar userId={person.id} name={person.name} />
                    <span className="min-w-0 flex-1 truncate font-medium">{person.name}</span>
                    {person.isOwner ? (
                      <span className="text-sm text-muted">Owner</span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Remove ${person.name}`}
                        onClick={() => remove(person)}
                        className="-mr-2 h-9 cursor-pointer rounded-lg px-2 text-sm font-medium hover:bg-desk disabled:cursor-default"
                      >
                        Remove
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}

          <p role="status" className="text-sm leading-relaxed text-pretty not-empty:mt-4">
            {message || (sharing ? '' : 'Loading…')}
          </p>
        </div>
      </dialog>
    </>
  );
}

function InviteLink({
  token,
  busy,
  onTurnOff,
}: {
  token: string;
  busy: boolean;
  onTurnOff: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/join/${token}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // The browser refused, so select the link for copying by hand.
      input.current?.select();
    }
  }

  return (
    <>
      <div className="mt-5 flex gap-2">
        <input
          ref={input}
          readOnly
          value={url}
          aria-label="Invite link"
          onFocus={(e) => e.currentTarget.select()}
          className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 text-[15px] text-ellipsis"
        />
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-marker px-4 font-semibold transition-colors hover:bg-[#f5cb1f]"
        >
          {copied ? (
            <Check className="size-4" aria-hidden />
          ) : (
            <Copy className="size-4" aria-hidden />
          )}
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <div className="mt-2 flex items-start justify-between gap-4 text-sm">
        <p className="leading-relaxed text-muted">
          Anyone with this link can edit after signing in with GitHub.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={onTurnOff}
          className="shrink-0 cursor-pointer leading-relaxed font-medium underline underline-offset-4 disabled:cursor-default"
        >
          Turn off
        </button>
      </div>
    </>
  );
}
