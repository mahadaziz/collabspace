import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import DocumentPage, { generateMetadata } from '@/app/doc/[id]/page';
import { DELETE, PATCH } from '@/app/api/documents/[id]/route';
import { POST } from '@/app/api/documents/route';
import { prisma } from '@/lib/prisma';
import { createDocument, createUser } from './data';
import { signInAs } from './session';

vi.mock('@/auth', () => import('./session'));
vi.mock('@/components/editor/Editor', () => ({ Editor: () => null }));

const paramsFor = (id: string) => ({ params: Promise.resolve({ id }) });
const findDocument = (id: string) => prisma.document.findUnique({ where: { id } });

let owner: string, editor: string, viewer: string, stranger: string, id: string;
beforeEach(async () => {
  [owner, editor, viewer, stranger] = await Promise.all([
    createUser(),
    createUser(),
    createUser(),
    createUser(),
  ]);
  id = await createDocument({ owner, editors: [editor], viewers: [viewer] });
});

describe('creating a document', () => {
  const create = (body: string, type: string) =>
    POST(
      new NextRequest('http://localhost:3000/api/documents', {
        method: 'POST',
        body,
        headers: { 'content-type': type, host: 'localhost:3000' },
      }),
    );

  test('makes the person who created it the owner', async () => {
    signInAs(stranger);

    const res = await create('{"title":"  Notes  "}', 'application/json');

    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    const document = await prisma.document.findUniqueOrThrow({
      where: { id },
      include: { collaborators: true },
    });
    expect(document).toMatchObject({ title: 'Notes', ownerId: stranger });
    expect(document.collaborators).toEqual([{ userId: stranger, documentId: id, role: 'owner' }]);
  });

  test('from the dashboard form opens it, and calls it Untitled if it has no name', async () => {
    signInAs(stranger);

    const res = await create('title=+', 'application/x-www-form-urlencoded');

    expect(res.status).toBe(303);
    const [, newId] = /^http:\/\/localhost:3000\/doc\/(.+)$/.exec(res.headers.get('location')!)!;
    expect(await findDocument(newId)).toMatchObject({ title: 'Untitled', ownerId: stranger });
  });

  test('needs a session', async () => {
    signInAs(null);
    expect((await create('{}', 'application/json')).status).toBe(401);
  });
});

describe('renaming a document', () => {
  const rename = (title: unknown) =>
    PATCH(
      new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({ title }) }),
      paramsFor(id),
    );

  test('is allowed for the owner and for editors', async () => {
    signInAs(owner);
    expect((await rename('By the owner')).status).toBe(204);
    expect(await findDocument(id)).toMatchObject({ title: 'By the owner' });

    signInAs(editor);
    expect((await rename('By an editor')).status).toBe(204);
    expect(await findDocument(id)).toMatchObject({ title: 'By an editor' });
  });

  test('is refused for everyone else', async () => {
    for (const user of [viewer, stranger, null]) {
      signInAs(user);
      expect((await rename('Hacked')).status).toBe(404);
    }
    expect(await findDocument(id)).toMatchObject({ title: 'Original title' });
  });

  test('needs a name', async () => {
    signInAs(owner);
    for (const title of ['', '   ', 5, undefined]) {
      expect((await rename(title)).status).toBe(400);
    }
    expect(await findDocument(id)).toMatchObject({ title: 'Original title' });
  });

  test('does not count as an edit', async () => {
    const before = await findDocument(id);
    signInAs(owner);
    await rename('New name');
    expect((await findDocument(id))?.updatedAt).toEqual(before?.updatedAt);
  });
});

describe('deleting a document', () => {
  const remove = () => DELETE(new Request('http://localhost', { method: 'DELETE' }), paramsFor(id));

  test('is refused for everyone but the owner', async () => {
    for (const user of [editor, viewer, stranger, null]) {
      signInAs(user);
      expect((await remove()).status).toBe(404);
    }
    expect(await findDocument(id)).not.toBeNull();
  });

  test('removes everyone’s access and the invite link with it', async () => {
    await prisma.inviteLink.create({ data: { documentId: id, token: `link-${id}` } });
    signInAs(owner);

    expect((await remove()).status).toBe(204);

    expect(await findDocument(id)).toBeNull();
    expect(await prisma.documentCollaborator.count({ where: { documentId: id } })).toBe(0);
    expect(await prisma.inviteLink.count({ where: { documentId: id } })).toBe(0);
  });
});

describe('the document page', () => {
  test('looks like it does not exist to someone without access', async () => {
    signInAs(stranger);

    await expect(DocumentPage(paramsFor(id))).rejects.toMatchObject({
      digest: expect.stringContaining('404'),
    });
    expect(await generateMetadata(paramsFor(id))).toEqual({ title: 'Document' });
  });

  test('sends signed-out visitors to sign in', async () => {
    signInAs(null);

    await expect(DocumentPage(paramsFor(id))).rejects.toMatchObject({
      digest: expect.stringContaining('/sign-in'),
    });
    expect(await generateMetadata(paramsFor(id))).toEqual({ title: 'Document' });
  });
});
