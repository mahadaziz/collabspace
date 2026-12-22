'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { GitHubIcon } from '@/components/brand/GitHubIcon';

export function SignInButton({
  className = '',
  redirectTo = '/dashboard',
}: {
  className?: string;
  redirectTo?: string;
}) {
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        setPending(true);
        signIn('github', { redirectTo }).catch(() => setPending(false));
      }}
      className={`inline-flex h-12 cursor-pointer items-center justify-center gap-2.5 rounded-lg bg-ink px-5 font-semibold text-white transition-colors hover:bg-black disabled:cursor-default disabled:opacity-70 ${className}`}
    >
      <GitHubIcon />
      {pending ? 'Opening GitHub…' : 'Sign in with GitHub'}
    </button>
  );
}
