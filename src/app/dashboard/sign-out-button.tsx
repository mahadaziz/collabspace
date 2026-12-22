'use client';

import { signOut } from 'next-auth/react';

export function SignOutButton() {
  return (
    <button
      type="button"
      onClick={() => signOut({ redirectTo: '/' })}
      className="cursor-pointer py-2 text-[15px] font-medium text-muted hover:text-ink hover:underline"
    >
      Sign out
    </button>
  );
}
