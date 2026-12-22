import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';

export default function InviteNotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-marker px-6 py-6 sm:px-10">
      <Link href="/" className="self-start">
        <Logo />
      </Link>
      <div className="my-auto max-w-xl py-12">
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-balance md:text-5xl">
          This invite link doesn’t work any more
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-pretty text-marker-ink">
          The owner may have turned it off or replaced it. Ask them for a new one.
        </p>
        <Link
          href="/"
          className="mt-7 inline-flex h-12 items-center rounded-lg bg-ink px-5 font-semibold text-white hover:bg-black"
        >
          Go to Collabspace
        </Link>
      </div>
    </main>
  );
}
