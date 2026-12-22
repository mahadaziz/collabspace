import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { createDocument, createUser } from './data';
import { eventually } from './eventually';
import { startSyncServer, synced, type SyncServer } from './sync-server';

const MESSAGE_RENAMED = 101;

let server: SyncServer;
beforeAll(async () => {
  server = await startSyncServer();
});
afterAll(() => server.stop());

async function openWithTwoPeople(text?: string) {
  const [owner, editor] = await Promise.all([createUser(), createUser()]);
  const id = await createDocument({ owner, editors: [editor], text });
  return Promise.all([server.open(id, owner), server.open(id, editor)]);
}

test('a document opens with its saved text', async () => {
  const owner = await createUser();
  const id = await createDocument({ owner, text: 'Saved last week' });

  const { body } = await server.open(id, owner);

  expect(body.toString()).toBe('Saved last week');
});

test('edits reach the other person, in both directions', async () => {
  const [ann, ben] = await openWithTwoPeople();

  ann.body.insert(0, 'Hello');
  await eventually(() => expect(ben.body.toString()).toBe('Hello'));
  ben.body.insert(5, ' there');
  await eventually(() => expect(ann.body.toString()).toBe('Hello there'));
});

test('edits made while disconnected are merged, and none are lost', async () => {
  const [ann, ben] = await openWithTwoPeople('Agenda');
  ann.provider.disconnect();
  ben.provider.disconnect();

  ann.body.insert(0, 'Monday: ');
  ben.body.insert(6, ', then lunch');
  ann.body.delete(ann.body.length - 1, 1);
  expect(ann.body.toString()).toBe('Monday: Agend');
  expect(ben.body.toString()).toBe('Agenda, then lunch');

  ann.provider.connect();
  ben.provider.connect();
  await Promise.all([synced(ann.provider), synced(ben.provider)]);

  await eventually(() => {
    expect(ann.body.toString()).toBe('Monday: Agend, then lunch');
    expect(ben.body.toString()).toBe('Monday: Agend, then lunch');
  });
});

test('people see who else is in the document, until they leave', async () => {
  const [ann, ben] = await openWithTwoPeople();
  const namesBenSees = () =>
    [...ben.provider.awareness.getStates().values()].map((state) => state.user?.name);

  ann.provider.awareness.setLocalStateField('user', { name: 'Ann' });
  await eventually(() => expect(namesBenSees()).toContain('Ann'));

  ann.provider.disconnect();
  await eventually(() => expect(namesBenSees()).not.toContain('Ann'));
});

test('renaming a document tells everyone except the person who did it', async () => {
  const [ann, ben] = await openWithTwoPeople();
  const [annIsTold, benIsTold] = [vi.fn(), vi.fn()];
  ann.provider.messageHandlers[MESSAGE_RENAMED] = annIsTold;
  ben.provider.messageHandlers[MESSAGE_RENAMED] = benIsTold;

  ann.provider.ws?.send(Uint8Array.of(MESSAGE_RENAMED));

  await eventually(() => expect(benIsTold).toHaveBeenCalledOnce());
  // Messages arrive in order, so once this edit is here a notice would be too.
  ben.body.insert(0, 'x');
  await eventually(() => expect(ann.body.toString()).toBe('x'));
  expect(annIsTold).not.toHaveBeenCalled();
});
