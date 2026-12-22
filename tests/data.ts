import { randomUUID } from 'node:crypto';
import * as Y from 'yjs';
import { prisma } from '@/lib/prisma';

// Every test makes its own users and documents, so tests can't affect each
// other and nothing has to be deleted between them.

export async function createUser(name = 'Someone'): Promise<string> {
  const { id } = await prisma.user.create({ data: { name } });
  return id;
}

type NewDocument = { owner: string; editors?: string[]; viewers?: string[]; text?: string };

export async function createDocument({ owner, editors = [], viewers = [], text }: NewDocument) {
  const id = randomUUID();
  await prisma.document.create({
    data: {
      id,
      title: 'Original title',
      ownerId: owner,
      content: text === undefined ? new Uint8Array() : snapshotOf(text),
      collaborators: {
        create: [
          { userId: owner, role: 'owner' },
          ...editors.map((userId) => ({ userId, role: 'editor' as const })),
          ...viewers.map((userId) => ({ userId, role: 'viewer' as const })),
        ],
      },
    },
  });
  return id;
}

function snapshotOf(text: string) {
  const ydoc = new Y.Doc();
  ydoc.getText('body').insert(0, text);
  return new Uint8Array(Y.encodeStateAsUpdate(ydoc));
}

/** The text that is in Postgres right now, or null if nothing was ever saved. */
export async function savedText(documentId: string): Promise<string | null> {
  const { content } = await prisma.document.findUniqueOrThrow({ where: { id: documentId } });
  if (content.length === 0) return null;
  const ydoc = new Y.Doc();
  Y.applyUpdate(ydoc, new Uint8Array(content));
  return ydoc.getText('body').toString();
}

export async function hasAccess(userId: string, documentId: string): Promise<boolean> {
  return (await prisma.documentCollaborator.count({ where: { userId, documentId } })) > 0;
}
