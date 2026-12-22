'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Ellipsis, PencilLine, Trash2 } from 'lucide-react';
import { DeleteDialog } from '@/components/documents/DeleteDialog';
import { RenameDialog } from '@/components/documents/RenameDialog';

type DocumentMenuProps = {
  docId: string;
  title: string;
  isOwner: boolean;
  shared: boolean;
};

// Enough for the menu and the gap to its button. With less, it opens upwards.
const MENU_SPACE = 110;

const ITEM =
  'flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-[15px] font-medium hover:bg-desk';

export function DocumentMenu({ docId, title, isOwner, shared }: DocumentMenuProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null);

  // An open popover is positioned from the top of the page, not from its button.
  function placeMenu() {
    if (!button.current || !menu.current) return;
    const { top, bottom, right } = button.current.getBoundingClientRect();
    const opensUp = bottom + MENU_SPACE > window.innerHeight;
    menu.current.style.top = `${window.scrollY + (opensUp ? top - 4 : bottom + 4)}px`;
    menu.current.style.translate = opensUp ? '0 -100%' : '';
    menu.current.style.right = `${document.documentElement.clientWidth - right}px`;
  }

  // The browser can open the menu by itself before React has loaded.
  useLayoutEffect(() => {
    if (menu.current?.offsetHeight) placeMenu();
  }, []);

  function choose(choice: 'rename' | 'delete') {
    // Puts focus back on the button, which is where it returns after the dialog.
    menu.current?.hidePopover();
    setDialog(choice);
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={id}
        aria-label={`Options for ${title}`}
        className="flex size-9 cursor-pointer items-center justify-center rounded-lg hover:bg-line/60"
      >
        <Ellipsis className="size-5" aria-hidden />
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        onBeforeToggle={placeMenu}
        className="absolute inset-auto w-44 rounded-xl border border-line bg-paper p-1.5 text-ink shadow-sheet"
      >
        <button type="button" onClick={() => choose('rename')} className={ITEM}>
          <PencilLine className="size-4" aria-hidden />
          Rename
        </button>
        {isOwner && (
          <button type="button" onClick={() => choose('delete')} className={ITEM}>
            <Trash2 className="size-4" aria-hidden />
            Delete
          </button>
        )}
      </div>
      <RenameDialog
        docId={docId}
        title={title}
        open={dialog === 'rename'}
        onClose={() => setDialog(null)}
      />
      {isOwner && (
        <DeleteDialog
          docId={docId}
          title={title}
          shared={shared}
          open={dialog === 'delete'}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
