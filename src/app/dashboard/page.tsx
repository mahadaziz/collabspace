import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plus } from 'lucide-react';
import { auth } from '@/auth';
import { Logo } from '@/components/brand/Logo';
import { Avatar } from '@/components/ui/Avatar';
import { previewBlocks } from '@/lib/doc-preview';
import { MAX_TITLE_LENGTH } from '@/lib/document-title';
import { prisma } from '@/lib/prisma';
import { formatRelativeTime } from '@/lib/relative-time';
import { DocumentCard } from './document-card';
import { SignOutButton } from './sign-out-button';

export const metadata: Metadata = { title: 'Documents' };

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/sign-in');

  const collaborations = await prisma.documentCollaborator.findMany({
    where: { userId: session.user.id },
    include: {
      document: {
        include: {
          owner: { select: { name: true } },
          collaborators: { include: { user: { select: { id: true, name: true } } } },
        },
      },
    },
    orderBy: { document: { updatedAt: 'desc' } },
  });

  const userName = session.user.name ?? session.user.email ?? 'You';

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <Link href="/dashboard" className="flex">
            <Logo />
          </Link>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2.5 text-[15px] font-medium">
              <Avatar userId={session.user.id} name={userName} />
              <span className="hidden sm:inline">{userName}</span>
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8 md:py-14">
        {collaborations.length === 0 ? (
          <div className="grid items-center gap-10 rounded-2xl bg-marker px-6 py-12 sm:px-12 md:grid-cols-2 md:py-20">
            <div>
              <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-balance">
                Start your first document
              </h1>
              <p className="mt-3 mb-7 max-w-prose text-[17px] leading-relaxed text-marker-ink">
                Give it a name and start typing. Your work is saved a few seconds after you stop.
              </p>
              <NewDocumentForm />
            </div>
            <div aria-hidden className="hidden justify-center md:flex">
              <div className="h-64 w-52 rotate-3 rounded-md bg-paper px-6 pt-8 shadow-lifted">
                <span className="block h-6 w-0.5 bg-caret-blue" />
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
              <h1 className="text-4xl font-extrabold tracking-[-0.03em]">Documents</h1>
              <NewDocumentForm />
            </div>
            <ul className="mt-9 grid gap-x-7 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {collaborations.map(({ role, document }) => (
                <li key={document.id} className="min-w-0">
                  <DocumentCard
                    id={document.id}
                    title={document.title}
                    edited={formatRelativeTime(document.updatedAt)}
                    owner={role === 'owner' ? undefined : (document.owner.name ?? 'Anonymous')}
                    blocks={previewBlocks(document.content)}
                    people={
                      document.collaborators.length > 1
                        ? document.collaborators.map(({ user }) => ({
                            id: user.id,
                            name: user.name ?? 'Anonymous',
                          }))
                        : []
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}

function NewDocumentForm() {
  return (
    <form action="/api/documents" method="post" className="flex w-full gap-2 sm:w-auto">
      <input
        type="text"
        name="title"
        aria-label="Document name"
        placeholder="Document name"
        maxLength={MAX_TITLE_LENGTH}
        autoComplete="off"
        className="h-12 min-w-0 flex-1 rounded-lg border border-line bg-paper px-4 placeholder:text-muted sm:w-60"
      />
      <button
        type="submit"
        className="inline-flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-ink pr-5 pl-4 font-semibold text-white transition-colors hover:bg-black"
      >
        <Plus className="size-5" aria-hidden />
        Create
      </button>
    </form>
  );
}
