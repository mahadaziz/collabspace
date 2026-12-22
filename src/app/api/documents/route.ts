import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/auth';
import { cleanTitle } from '@/lib/document-title';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const contentType = req.headers.get('content-type') ?? '';
  let title: string | null = null;
  if (contentType.includes('application/json')) {
    const body = (await req.json().catch(() => ({}))) as { title?: unknown };
    title = cleanTitle(body.title);
  } else if (
    contentType.includes('application/x-www-form-urlencoded') ||
    contentType.includes('multipart/form-data')
  ) {
    const form = await req.formData();
    title = cleanTitle(form.get('title'));
  }

  const id = crypto.randomUUID();
  const userId = session.user.id;

  await prisma.$transaction([
    prisma.document.create({
      data: { id, title: title ?? 'Untitled', ownerId: userId, content: Buffer.alloc(0) },
    }),
    prisma.documentCollaborator.create({
      data: { userId, documentId: id, role: 'owner' },
    }),
  ]);

  if (contentType.includes('application/json')) {
    return NextResponse.json({ id }, { status: 201 });
  }
  // req.url reflects the internal upstream (http://0.0.0.0:3000/...) when
  // Next.js is behind Caddy, so build the absolute redirect from the
  // X-Forwarded-* headers Caddy sets.
  const proto = req.headers.get('x-forwarded-proto') ?? 'http';
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '';
  const base = host ? `${proto}://${host}` : req.url;
  return NextResponse.redirect(new URL(`/doc/${id}`, base), 303);
}
