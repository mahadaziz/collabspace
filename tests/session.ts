// Stands in for src/auth.ts, so a test can decide who is signed in:
// vi.mock('@/auth', () => import('./session'));

let currentUser: string | null = null;

export function signInAs(userId: string | null) {
  currentUser = userId;
}

export async function auth() {
  return currentUser ? { user: { id: currentUser } } : null;
}
