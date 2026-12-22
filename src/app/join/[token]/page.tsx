import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { SignInButton } from '@/app/sign-in/sign-in-button';
import { Logo } from '@/components/brand/Logo';
import { prisma } from '@/lib/prisma';

type Params = Promise<{ token: string }>;

// Chat apps show page titles in link previews, so the document's title stays out of it.
export const metadata: Metadata = {
  title: 'You’re invited to edit a document',
  robots: { index: false },
};

export default async function JoinPage({ params }: { params: Params }) {
  const { token } = await params;
  const [session, invite] = await Promise.all([
    auth(),
    prisma.inviteLink.findUnique({
      where: { token },
      select: {
        documentId: true,
        document: { select: { title: true, owner: { select: { name: true } } } },
      },
    }),
  ]);
  if (!invite) notFound();

  const userId = session?.user?.id;
  if (userId) {
    const joined = await prisma.documentCollaborator.count({
      where: { userId, documentId: invite.documentId },
    });
    if (joined > 0) redirect(`/doc/${invite.documentId}`);
  }

  return (
    <main className="flex min-h-dvh flex-col bg-marker px-6 py-6 sm:px-10">
      <Link href="/" className="self-start">
        <Logo />
      </Link>
      <div className="my-auto max-w-2xl py-12">
        <p className="text-[17px] text-marker-ink">
          {invite.document.owner.name ?? 'Someone'} invited you to edit
        </p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.03em] text-balance wrap-break-word md:text-5xl">
          {invite.document.title}
        </h1>
        {userId ? (
          <>
            <form action={`/api/join/${token}`} method="post" className="mt-8">
              <button
                type="submit"
                className="h-12 cursor-pointer rounded-lg bg-ink px-5 font-semibold text-white transition-colors hover:bg-black"
              >
                Join and start editing
              </button>
            </form>
            <p className="mt-4 text-sm leading-relaxed text-marker-ink">
              You’ll join as {session.user?.name ?? 'Anonymous'}. Everyone in the document can see
              your name.
            </p>
          </>
        ) : (
          <>
            <SignInButton className="mt-8" redirectTo={`/join/${token}`} />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-marker-ink">
              GitHub shares your name, email address and profile picture. People in the document see
              only your name.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
