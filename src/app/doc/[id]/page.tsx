import { cache } from 'react';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { Editor } from '@/components/editor/Editor';

type Params = Promise<{ id: string }>;

// Shared by generateMetadata and the page, so the title is only read for people with access.
const getAccess = cache((userId: string, documentId: string) =>
  prisma.documentCollaborator.findUnique({
    where: { userId_documentId: { userId, documentId } },
    include: { document: { select: { title: true } } },
  }),
);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const session = await auth();
  const access = session?.user?.id ? await getAccess(session.user.id, id) : null;
  return { title: access?.document.title ?? 'Document' };
}

export default async function DocumentPage({ params }: { params: Params }) {
  const { id } = await params;

  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in');

  const access = await getAccess(session.user.id, id);
  if (!access) notFound();

  const cookieStore = await cookies();
  const token =
    cookieStore.get('authjs.session-token')?.value ??
    cookieStore.get('__Secure-authjs.session-token')?.value;
  if (!token) redirect('/sign-in');

  return (
    <Editor
      docId={id}
      title={access.document.title}
      token={token}
      userId={session.user.id}
      userName={session.user.name ?? 'Anonymous'}
      isOwner={access.role === 'owner'}
    />
  );
}
