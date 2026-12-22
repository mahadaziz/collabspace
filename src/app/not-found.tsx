import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col bg-marker px-6 py-6 sm:px-10">
      <Link href="/" className="self-start">
        <Logo />
      </Link>
      <div className="my-auto max-w-xl py-12">
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-balance md:text-5xl">
          There’s nothing at this address
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-pretty text-marker-ink">
          The link may be wrong, or it may be a document you don’t have access to.
        </p>
        <Link
          href="/"
          className="mt-7 inline-flex h-12 items-center rounded-lg bg-ink px-5 font-semibold text-white hover:bg-black"
        >
          Go to your documents
        </Link>
      </div>
    </main>
  );
}
