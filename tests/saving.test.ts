import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { prisma } from '@/lib/prisma';
import { createDocument, createUser, savedText } from './data';
import { eventually } from './eventually';
import { startSyncServer, type SyncServer } from './sync-server';

// These wait for the server's real 10 second pause, so they run side by side.
describe.concurrent('while people are working', () => {
  let server: SyncServer;
  beforeAll(async () => {
    server = await startSyncServer();
  });
  afterAll(() => server.stop());

  test('a document is saved once, after 10 seconds without edits', async ({ expect }) => {
    const owner = await createUser();
    const id = await createDocument({ owner });
    const { body } = await server.open(id, owner);

    for (const word of ['One', ' two', ' three', ' four']) {
      body.insert(body.length, word);
      await sleep(1_000);
    }
    const stoppedTyping = Date.now() - 1_000;
    await sleep(6_000);
    expect(await savedText(id)).toBeNull();

    await eventually(async () => expect(await savedText(id)).toBe('One two three four'));
    expect(Date.now() - stoppedTyping).toBeGreaterThan(9_500);
    expect(server.log().split(`snapshotted ${id}`)).toHaveLength(2);
  });

  test('cursors and names are never saved', async ({ expect }) => {
    const owner = await createUser();
    const id = await createDocument({ owner });
    const { provider } = await server.open(id, owner);

    provider.awareness.setLocalStateField('user', { name: 'Ann' });
    await sleep(11_000);

    expect(await savedText(id)).toBeNull();
    expect(server.log()).not.toContain(`snapshotted ${id}`);
  });
});

describe('when a deploy stops the server', () => {
  test('edits that were just made are saved in every open document', async () => {
    const server = await startSyncServer();
    const [ann, ben] = await Promise.all([createUser(), createUser()]);
    const ids = await Promise.all(
      ['a', 'b', 'c'].map(() => createDocument({ owner: ann, editors: [ben] })),
    );
    await Promise.all(
      ids.map(async (id) => {
        const [first, second] = await Promise.all([server.open(id, ann), server.open(id, ben)]);
        first.body.insert(0, 'Written by Ann. ');
        second.body.insert(0, 'Written by Ben. ');
      }),
    );

    expect(await server.stop()).toBe(0);

    for (const id of ids) {
      const text = await savedText(id);
      expect(text).toContain('Written by Ann.');
      expect(text).toContain('Written by Ben.');
    }
  });

  test('a document that was deleted while open does not hold it up', async () => {
    const server = await startSyncServer();
    const owner = await createUser();
    const [deleted, kept] = await Promise.all([
      createDocument({ owner }),
      createDocument({ owner }),
    ]);
    const clients = await Promise.all([server.open(deleted, owner), server.open(kept, owner)]);
    for (const { body } of clients) body.insert(0, 'Last words');
    await prisma.document.delete({ where: { id: deleted } });

    const started = Date.now();
    expect(await server.stop()).toBe(0);

    expect(Date.now() - started).toBeLessThan(5_000);
    expect(await savedText(kept)).toBe('Last words');
  });
});
