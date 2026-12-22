import { beforeEach, describe, expect, test, vi } from 'vitest';
import { DELETE as removePerson } from '@/app/api/documents/[id]/collaborators/[userId]/route';
import {
  DELETE as turnLinkOff,
  POST as turnLinkOn,
} from '@/app/api/documents/[id]/invite-link/route';
import { GET as readSharing } from '@/app/api/documents/[id]/sharing/route';
import { POST as join } from '@/app/api/join/[token]/route';
import { prisma } from '@/lib/prisma';
import type { SharingState } from '@/lib/sharing';
import { createDocument, createUser, hasAccess } from './data';
import { signInAs } from './session';

vi.mock('@/auth', () => import('./session'));

const request = () => new Request('http://localhost');
const paramsFor = <T>(params: T) => ({ params: Promise.resolve(params) });
const joinWith = (token: string) => join(request(), paramsFor({ token }));

let owner: string, editor: string, stranger: string, id: string;
beforeEach(async () => {
  [owner, editor, stranger] = await Promise.all([
    createUser('Olive'),
    createUser('Ed'),
    createUser('Sam'),
  ]);
  id = await createDocument({ owner, editors: [editor] });
});

async function inviteToken(): Promise<string> {
  signInAs(owner);
  const res = await turnLinkOn(request(), paramsFor({ id }));
  const { inviteToken } = (await res.json()) as SharingState;
  return inviteToken!;
}

describe('sharing settings', () => {
  test('show the owner who has access', async () => {
    signInAs(owner);
    const res = await readSharing(request(), paramsFor({ id }));
    expect(await res.json()).toEqual({
      inviteToken: null,
      people: [
        { id: owner, name: 'Olive', isOwner: true },
        { id: editor, name: 'Ed', isOwner: false },
      ],
    });
  });

  test('can’t be read or changed by anyone else', async () => {
    const token = await inviteToken();
    for (const user of [editor, stranger, null]) {
      signInAs(user);
      const responses = await Promise.all([
        readSharing(request(), paramsFor({ id })),
        turnLinkOn(request(), paramsFor({ id })),
        turnLinkOff(request(), paramsFor({ id })),
        removePerson(request(), paramsFor({ id, userId: editor })),
      ]);
      expect(responses.map((res) => res.status)).toEqual([404, 404, 404, 404]);
    }
    expect(await hasAccess(editor, id)).toBe(true);
    expect(await prisma.inviteLink.findUnique({ where: { token } })).not.toBeNull();
  });
});

describe('an invite link', () => {
  test('gives whoever uses it access as an editor', async () => {
    const token = await inviteToken();
    signInAs(stranger);

    const res = await joinWith(token);

    expect(res.headers.get('location')).toBe(`/doc/${id}`);
    const access = await prisma.documentCollaborator.findUniqueOrThrow({
      where: { userId_documentId: { userId: stranger, documentId: id } },
    });
    expect(access.role).toBe('editor');
  });

  test('stays the same when it is turned on again', async () => {
    expect(await inviteToken()).toBe(await inviteToken());
  });

  test('does not change the owner’s own role', async () => {
    const token = await inviteToken();
    await joinWith(token);
    const access = await prisma.documentCollaborator.findUniqueOrThrow({
      where: { userId_documentId: { userId: owner, documentId: id } },
    });
    expect(access.role).toBe('owner');
  });

  test('gives nothing to a visitor who isn’t signed in', async () => {
    const token = await inviteToken();
    signInAs(null);

    const res = await joinWith(token);

    expect(res.headers.get('location')).toBe(`/join/${token}`);
    expect(await prisma.documentCollaborator.count({ where: { documentId: id } })).toBe(2);
  });

  test('stops working once it is turned off', async () => {
    const token = await inviteToken();
    await turnLinkOff(request(), paramsFor({ id }));
    signInAs(stranger);

    await joinWith(token);

    expect(await hasAccess(stranger, id)).toBe(false);
  });
});

describe('removing someone', () => {
  test('takes their access away, and they can’t rejoin with the old link', async () => {
    const token = await inviteToken();
    await removePerson(request(), paramsFor({ id, userId: editor }));
    expect(await hasAccess(editor, id)).toBe(false);

    signInAs(editor);
    await joinWith(token);

    expect(await hasAccess(editor, id)).toBe(false);
  });

  test('never removes the owner', async () => {
    signInAs(owner);
    await removePerson(request(), paramsFor({ id, userId: owner }));
    expect(await hasAccess(owner, id)).toBe(true);
  });
});
