import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { prisma } from '@/lib/prisma';
import { createDocument, createUser } from './data';
import { eventually } from './eventually';
import { sessionToken, startSyncServer, type SyncServer } from './sync-server';

const NO_ACCESS = 4001;
const MESSAGE_ACCESS_CHANGED = 100;

let server: SyncServer;
beforeAll(async () => {
  server = await startSyncServer();
});
afterAll(() => server.stop());

describe('opening a document', () => {
  test('needs a valid session', async () => {
    const owner = await createUser();
    const id = await createDocument({ owner, text: 'Private' });
    const forged = await sessionToken(owner, { secret: 'a guess' });

    expect(await server.knock(id)).toEqual({ httpStatus: 401 });
    expect(await server.knock(id, 'nonsense')).toEqual({ httpStatus: 401 });
    expect(await server.knock(id, forged)).toEqual({ httpStatus: 401 });
  });

  test('needs access to that document, and sends nothing without it', async () => {
    const [owner, stranger] = await Promise.all([createUser(), createUser()]);
    const id = await createDocument({ owner, text: 'Private' });
    const token = await sessionToken(stranger);
    const refused = { closeCode: NO_ACCESS, messagesReceived: 0 };

    expect(await server.knock(id, token)).toEqual(refused);
    expect(await server.knock('no-such-document', token)).toEqual(refused);
  });

  test('works with the cookie name used over HTTPS too', async () => {
    const owner = await createUser();
    const id = await createDocument({ owner, text: 'Private' });

    const { body } = await server.open(id, owner, { cookie: '__Secure-authjs.session-token' });

    expect(body.toString()).toBe('Private');
  });
});

describe('someone who is removed while they have it open', () => {
  async function openAndRemoveEditor() {
    const [ownerId, editorId] = await Promise.all([createUser(), createUser()]);
    const id = await createDocument({ owner: ownerId, editors: [editorId], text: 'Plan' });
    const [owner, editor] = await Promise.all([
      server.open(id, ownerId),
      server.open(id, editorId),
    ]);
    await prisma.documentCollaborator.delete({
      where: { userId_documentId: { userId: editorId, documentId: id } },
    });
    return { owner, editor };
  }

  test('is disconnected as soon as the owner’s browser says so', async () => {
    const { owner, editor } = await openAndRemoveEditor();

    owner.provider.ws?.send(Uint8Array.of(MESSAGE_ACCESS_CHANGED));

    await eventually(() => expect(editor.closeCodes).toContain(NO_ACCESS));
    expect(owner.closeCodes).toEqual([]);
  });

  test('is disconnected at the next edit even if nobody says so', async () => {
    const { owner, editor } = await openAndRemoveEditor();

    owner.body.insert(0, 'New ');

    await eventually(() => expect(editor.closeCodes).toContain(NO_ACCESS));
    expect(owner.closeCodes).toEqual([]);
  });

  test('can no longer change the document or see changes to it', async () => {
    const { owner, editor } = await openAndRemoveEditor();
    owner.provider.ws?.send(Uint8Array.of(MESSAGE_ACCESS_CHANGED));
    await eventually(() => expect(editor.closeCodes).toContain(NO_ACCESS));

    editor.body.insert(0, 'Sneaky ');
    owner.body.insert(0, 'Secret ');
    // The editor's client keeps trying to reconnect. Wait for it to be refused.
    await eventually(() => expect(editor.closeCodes.length).toBeGreaterThan(2));

    expect(owner.body.toString()).toBe('Secret Plan');
    expect(editor.body.toString()).toBe('Sneaky Plan');
  });
});
