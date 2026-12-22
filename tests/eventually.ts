import { vi } from 'vitest';

/** Retries until the assertions pass. The limit is generous because CI machines can be slow. */
export function eventually<T>(assertions: () => T | Promise<T>): Promise<T> {
  return vi.waitFor(assertions, { timeout: 10_000, interval: 20 });
}
