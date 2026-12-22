import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { cleanTitle } from '@/lib/document-title';
import { prisma } from '@/lib/prisma';
import { notFoundResponse } from '@/lib/sharing';

type Context = { params: Promise<{ id: string }> };

/** Renames the document. Everyone who can edit it may do this. */
export async function PATCH(req: Request, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) return notFoundResponse();
  const canEdit = await prisma.documentCollaborator.count({
    where: { documentId: id, userId: session.user.id, role: { not: 'viewer' } },
  });
  if (canEdit === 0) return notFoundResponse();

  const body = (await req.json().catch(() => null)) as { title?: unknown } | null;
  const title = cleanTitle(body?.title);
  if (!title) return NextResponse.json({ error: 'title is required' }, { status: 400 });

  // Raw SQL because Prisma would bump updatedAt, which is shown as the time of
  // the last edit and decides the order of the dashboard.
  await prisma.$executeRaw`UPDATE "Document" SET "title" = ${title} WHERE "id" = ${id}`;
  return new Response(null, { status: 204 });
}

/** Deletes the document for everyone. Its collaborators and invite link go with it. */
export async function DELETE(_req: Request, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user?.id) return notFoundResponse();

  const { count } = await prisma.document.deleteMany({ where: { id, ownerId: session.user.id } });
  return count === 0 ? notFoundResponse() : new Response(null, { status: 204 });
}
