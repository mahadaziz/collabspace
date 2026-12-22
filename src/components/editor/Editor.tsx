'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, PencilLine } from 'lucide-react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import { RenameDialog } from '@/components/documents/RenameDialog';
import { colorForUserId } from '@/lib/user-color';
import { ConnectionStatus } from './ConnectionStatus';
import { Presence } from './Presence';
import { ShareDialog } from './ShareDialog';
import { Toolbar } from './Toolbar';
import { useCollabConnection, type CollabConnection } from './useCollabConnection';

const TITLE_ID = 'document-title';

type EditorProps = {
  docId: string;
  title: string;
  token: string;
  userId: string;
  userName: string;
  isOwner: boolean;
};

export function Editor({ docId, title, token, userId, userName, isOwner }: EditorProps) {
  const { connection, accessLost, announceAccessChange, announceRename, confirmLeaving } =
    useCollabConnection(docId, token);
  const [renaming, setRenaming] = useState(false);
  const color = colorForUserId(userId);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-3 bg-paper px-3 pt-3 pb-1.5 sm:px-5">
        <Link
          href="/dashboard"
          onNavigate={(event) => {
            if (!confirmLeaving()) event.preventDefault();
          }}
          aria-label="Back to documents"
          title="Back to documents"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-desk"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <h1 id={TITLE_ID} className="flex min-w-0 flex-1 text-lg font-bold tracking-tight">
          {accessLost ? (
            <span className="truncate">{title}</span>
          ) : (
            <button
              type="button"
              title="Rename"
              onClick={() => setRenaming(true)}
              className="-ml-2 flex h-10 min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2 hover:bg-desk"
            >
              <span className="truncate">{title}</span>
              <PencilLine className="size-4 shrink-0 text-muted" aria-hidden />
            </button>
          )}
        </h1>
        {!accessLost && <ConnectionStatus provider={connection?.provider} />}
        <Presence
          awareness={connection?.provider.awareness}
          self={{ id: userId, name: userName, color }}
        />
        {isOwner && !accessLost && (
          <ShareDialog docId={docId} title={title} onRemoved={announceAccessChange} />
        )}
      </header>
      {!accessLost && (
        <RenameDialog
          docId={docId}
          title={title}
          open={renaming}
          onClose={() => setRenaming(false)}
          onRenamed={announceRename}
        />
      )}
      {connection ? (
        <EditorSurface
          connection={connection}
          userId={userId}
          userName={userName}
          color={color}
          accessLost={accessLost}
        />
      ) : (
        <Layout toolbar={null}>{null}</Layout>
      )}
    </div>
  );
}

function EditorSurface({
  connection: { ydoc, provider },
  userId,
  userName,
  color,
  accessLost,
}: {
  connection: CollabConnection;
  userId: string;
  userName: string;
  color: string;
  accessLost: boolean;
}) {
  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({ undoRedo: false }),
        Collaboration.configure({ document: ydoc }),
        CollaborationCaret.configure({
          provider,
          user: { id: userId, name: userName, color },
        }),
      ],
      editorProps: { attributes: { 'aria-labelledby': TITLE_ID } },
      immediatelyRender: false,
    },
    [ydoc, provider, userId, userName, color],
  );

  useEffect(() => {
    if (accessLost) editor?.setEditable(false);
  }, [editor, accessLost]);

  return (
    <Layout
      toolbar={
        accessLost ? (
          <p role="alert" className="flex h-full items-center gap-2 px-2 text-sm font-medium">
            <span aria-hidden className="size-2 shrink-0 rounded-full bg-caret-rose" />
            This document was deleted, or you no longer have access. This copy is read-only.
          </p>
        ) : (
          editor && <Toolbar editor={editor} />
        )
      }
    >
      <EditorContent
        editor={editor}
        className="doc prose prose-lg flex max-w-none flex-1 flex-col [&_.ProseMirror]:flex-1 [&_.ProseMirror]:px-6 [&_.ProseMirror]:py-10 sm:[&_.ProseMirror]:px-16 sm:[&_.ProseMirror]:py-16 lg:[&_.ProseMirror]:px-24"
      />
    </Layout>
  );
}

function Layout({ toolbar, children }: { toolbar: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="sticky top-0 z-10 overflow-x-auto border-b border-line bg-paper px-3 pb-2 sm:px-5">
        <div className="h-9">{toolbar}</div>
      </div>
      <main className="flex flex-1 flex-col sm:px-6 sm:py-10">
        <div className="mx-auto flex w-full max-w-[52rem] flex-1 flex-col bg-paper shadow-sheet sm:min-h-[60rem] sm:rounded-sm">
          {children}
        </div>
      </main>
    </>
  );
}
