import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { GitHubIcon } from '@/components/brand/GitHubIcon';
import { Logo } from '@/components/brand/Logo';
import { DataFlow } from '@/components/landing/DataFlow';
import { LiveDemo } from '@/components/landing/LiveDemo';
import { AUTHOR_URL, REPO_URL } from '@/lib/site';
import { SignInButton } from './sign-in/sign-in-button';

const NOTES = [
  {
    title: 'Merging',
    body: 'Yjs is a CRDT library: every character has its own identity, so edits made apart combine to the same result on every machine, whatever order they arrive in.',
  },
  {
    title: 'Access',
    body: 'The sync server checks your session and your access to the document before it sends any of it.',
  },
  {
    title: 'Deployment',
    body: 'Terraform describes the AWS setup. A push to main runs the checks, builds two Docker images and rolls them out to EC2 behind Caddy.',
  },
  {
    title: 'Built with',
    body: 'Next.js, React, TypeScript, Tailwind CSS, Tiptap, Yjs, Auth.js, Prisma, Postgres on Neon, Docker, Terraform and GitHub Actions.',
  },
];

export default async function Home() {
  const session = await auth();
  if (session) redirect('/dashboard');

  return (
    <>
      <div className="bg-marker">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <Logo />
          <nav className="flex items-center gap-5 text-[15px] font-semibold">
            <a href={REPO_URL} className="hidden py-2 hover:underline sm:block">
              Source code
            </a>
            <Link href="/sign-in" className="py-2 hover:underline">
              Sign in
            </Link>
          </nav>
        </header>

        <div className="mx-auto max-w-6xl px-5 pt-8 pb-14 sm:px-8 md:pt-10">
          <div className="grid items-end gap-x-12 gap-y-6 md:grid-cols-[1.25fr_1fr]">
            <h1 className="text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.04] font-extrabold tracking-[-0.03em] text-balance">
              Write in the same document at the same time
            </h1>
            <div>
              <p className="max-w-prose text-[17px] leading-relaxed text-pretty text-marker-ink">
                Collabspace is a real-time document editor. The two screens below run it right here
                in your browser: type in either one, or cut the connection and watch the edits
                merge.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <SignInButton />
                <a
                  href={REPO_URL}
                  className="py-2 text-[15px] font-semibold underline underline-offset-4 sm:hidden"
                >
                  Source code
                </a>
              </div>
            </div>
          </div>
          <div className="mt-10">
            <LiveDemo />
          </div>
        </div>
      </div>

      <main className="bg-paper">
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 md:py-24">
          <h2 className="max-w-2xl text-3xl font-extrabold tracking-[-0.02em] text-balance md:text-4xl">
            How an edit reaches everyone else
          </h2>
          <div className="mt-10">
            <DataFlow />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 md:pb-24">
          <h2 className="text-3xl font-extrabold tracking-[-0.02em] md:text-4xl">Under the hood</h2>
          <dl className="mt-8 border-t border-line">
            {NOTES.map((note) => (
              <div
                key={note.title}
                className="grid gap-x-12 gap-y-1 border-b border-line py-5 md:grid-cols-[1fr_2.2fr]"
              >
                <dt className="text-lg font-bold tracking-tight">{note.title}</dt>
                <dd className="max-w-prose text-[17px] leading-relaxed text-muted">{note.body}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="bg-ink text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-10 sm:px-8">
          <p className="text-[17px]">
            Built by{' '}
            <a href={AUTHOR_URL} className="font-semibold underline underline-offset-4">
              mahadaziz
            </a>
          </p>
          <a
            href={REPO_URL}
            className="inline-flex h-11 items-center gap-2.5 rounded-lg bg-marker px-4 text-[15px] font-semibold text-ink hover:bg-white"
          >
            <GitHubIcon />
            Read the source
          </a>
        </div>
      </footer>
    </>
  );
}
