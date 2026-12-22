import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { Logo } from '@/components/brand/Logo';
import { SignInButton } from './sign-in-button';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage() {
  const session = await auth();
  if (session) redirect('/dashboard');

  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] bg-paper md:grid-cols-[1.1fr_1fr] md:grid-rows-1">
      <div className="flex flex-col justify-between gap-10 overflow-hidden bg-marker px-6 py-6 sm:px-10 md:py-8">
        <Link href="/" className="self-start">
          <Logo />
        </Link>
        <Illustration />
        <span aria-hidden className="hidden md:block" />
      </div>

      <div className="flex items-start justify-center px-6 py-12 sm:px-10 md:items-center">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-extrabold tracking-[-0.02em]">Sign in</h1>
          <p className="mt-3 leading-relaxed text-muted">
            Your documents are tied to your GitHub account, so there is no password to create.
          </p>
          <SignInButton className="mt-7 w-full" />
          <p className="mt-5 text-sm leading-relaxed text-muted">
            GitHub shares your name, email address and profile picture. Collabspace can’t see your
            private repositories or change anything on your account.
          </p>
        </div>
      </div>
    </main>
  );
}

function Illustration() {
  return (
    <p
      aria-hidden
      className="pt-6 pb-4 font-serif text-[clamp(2.25rem,6vw,5rem)] leading-[1.35] select-none"
    >
      We could meet
      <Caret name="Priya" color="var(--color-caret-blue)" />
      <br />
      on{' '}
      <span className="bg-linear-to-b from-transparent from-18% via-white/75 via-18% to-white/75 px-[0.1em]">
        Thursday
      </span>
      <Caret name="Tom" color="var(--color-caret-rose)" />
      <br />
      after lunch.
    </p>
  );
}

function Caret({ name, color }: { name: string; color: string }) {
  return (
    <span className="relative" style={{ color }}>
      <span className="absolute top-[0.08em] ml-[0.06em] h-[1.2em] w-[3px] bg-current" />
      <span className="absolute -top-3 left-[0.06em] rounded-md rounded-bl-none bg-current px-2 py-1 font-sans text-sm leading-tight font-semibold">
        <span className="text-white">{name}</span>
      </span>
    </span>
  );
}
