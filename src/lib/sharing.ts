import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export type SharingState = {
  /** Null while the invite link is off. */
  inviteToken: string | null;
  people: { id: string; name: string; isOwner: boolean }[];
};

export function newInviteToken(): string {
  return randomBytes(16).toString('base64url');
}

/** Only the owner may see or change who a document is shared with. */
export async function ownsDocument(documentId: string): Promise<boolean> {
  const session = await auth();
  if (!session?.user?.id) return false;
  const owned = await prisma.document.count({
    where: { id: documentId, ownerId: session.user.id },
  });
  return owned > 0;
}

/** The same answer for "no such document" and "not yours", so ids can't be probed. */
export function notFoundResponse(): NextResponse {
  return NextResponse.json({ error: 'not found' }, { status: 404 });
}

export async function sharingResponse(documentId: string): Promise<NextResponse<SharingState>> {
  const [link, collaborators] = await Promise.all([
    prisma.inviteLink.findUnique({ where: { documentId } }),
    prisma.documentCollaborator.findMany({
      where: { documentId },
      include: { user: { select: { name: true } } },
      orderBy: [{ role: 'asc' }, { user: { name: 'asc' } }],
    }),
  ]);
  return NextResponse.json({
    inviteToken: link?.token ?? null,
    people: collaborators.map(({ userId, role, user }) => ({
      id: userId,
      name: user.name ?? 'Anonymous',
      isOwner: role === 'owner',
    })),
  });
}
