import Link from 'next/link';
import { Avatar } from '@/components/ui/Avatar';
import type { PreviewBlock } from '@/lib/doc-preview';
import { DocumentMenu } from './document-menu';

export type DocumentCardProps = {
  id: string;
  title: string;
  edited: string;
  /** The owner's name when the document belongs to someone else. */
  owner?: string;
  blocks: PreviewBlock[];
  /** Everyone with access, or empty when the document isn't shared. */
  people: { id: string; name: string }[];
};

export function DocumentCard({ id, title, edited, owner, blocks, people }: DocumentCardProps) {
  return (
    <article className="group relative">
      <div className="relative h-52 overflow-hidden rounded-xl bg-line/60 px-6 pt-6 transition-colors group-hover:bg-marker">
        <div className="h-full rounded-t-md bg-paper px-5 pt-5 shadow-sheet transition-transform duration-200 group-hover:-translate-y-1">
          <Preview blocks={blocks} />
        </div>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="truncate font-bold tracking-tight">
            {/* Stretched over the whole card. The menu sits on top of it. */}
            <Link
              href={`/doc/${id}`}
              className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-caret-blue"
            >
              {title}
            </Link>
          </h2>
          <p className="mt-0.5 text-sm text-muted">Edited {edited}</p>
          {owner && <p className="truncate text-sm text-muted">Owned by {owner}</p>}
        </div>
        <div className="-mt-1.5 flex shrink-0 items-center gap-2">
          {people.length > 0 && (
            <div className="flex -space-x-1">
              <span className="sr-only">Shared with {people.map((p) => p.name).join(', ')}</span>
              {people.slice(0, 3).map((person) => (
                <Avatar
                  key={person.id}
                  userId={person.id}
                  name={person.name}
                  className="size-7 text-[11px] ring-2 ring-desk"
                />
              ))}
            </div>
          )}
          <div className="relative -mr-1">
            <DocumentMenu
              docId={id}
              title={title}
              isOwner={owner === undefined}
              shared={people.length > 0}
            />
          </div>
        </div>
      </div>
    </article>
  );
}

function Preview({ blocks }: { blocks: PreviewBlock[] }) {
  if (blocks.length === 0) return <p className="font-serif text-xs text-muted">Nothing here yet</p>;

  return (
    <div className="space-y-1.5 font-serif text-xs leading-normal" aria-hidden>
      {blocks.map((block, i) =>
        block.kind === 'heading' ? (
          <p key={i} className="font-sans text-sm font-bold tracking-tight">
            {block.text}
          </p>
        ) : (
          <p key={i} className={block.kind === 'item' ? 'flex gap-1.5' : undefined}>
            {block.kind === 'item' && <span>•</span>}
            <span className="min-w-0">{block.text}</span>
          </p>
        ),
      )}
    </div>
  );
}
