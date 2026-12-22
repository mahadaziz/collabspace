import { colorForUserId } from '@/lib/user-color';

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return (
    letters
      .map((w) => Array.from(w)[0])
      .join('')
      .toUpperCase() || '?'
  );
}

/** Initials on the same colour this person's caret has inside a document. */
export function Avatar({
  userId,
  name,
  color,
  className = 'size-8 text-xs',
}: {
  userId: string;
  name: string;
  color?: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none ${className}`}
      style={{ backgroundColor: color ?? colorForUserId(userId) }}
    >
      {initials(name)}
    </span>
  );
}
