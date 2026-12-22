export const MAX_TITLE_LENGTH = 120;

/** The title to store for what someone typed, or null if there is nothing left of it. */
export function cleanTitle(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value.trim().slice(0, MAX_TITLE_LENGTH) || null;
}
