'use client';

import { Fragment } from 'react';
import { useEditorState, type Editor } from '@tiptap/react';
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Redo2,
  SquareCode,
  Strikethrough,
  TextQuote,
  Underline,
  Undo2,
  type LucideIcon,
} from 'lucide-react';

type Tool = {
  label: string;
  icon: LucideIcon;
  run: (editor: Editor) => void;
  isActive?: (editor: Editor) => boolean;
  isDisabled?: (editor: Editor) => boolean;
};

const heading = (level: 1 | 2 | 3, icon: LucideIcon): Tool => ({
  label: `Heading ${level}`,
  icon,
  run: (e) => e.chain().focus().toggleHeading({ level }).run(),
  isActive: (e) => e.isActive('heading', { level }),
});

const GROUPS: Tool[][] = [
  [
    {
      label: 'Undo',
      icon: Undo2,
      run: (e) => e.chain().focus().undo().run(),
      isDisabled: (e) => !e.can().undo(),
    },
    {
      label: 'Redo',
      icon: Redo2,
      run: (e) => e.chain().focus().redo().run(),
      isDisabled: (e) => !e.can().redo(),
    },
  ],
  [heading(1, Heading1), heading(2, Heading2), heading(3, Heading3)],
  [
    {
      label: 'Bold',
      icon: Bold,
      run: (e) => e.chain().focus().toggleBold().run(),
      isActive: (e) => e.isActive('bold'),
    },
    {
      label: 'Italic',
      icon: Italic,
      run: (e) => e.chain().focus().toggleItalic().run(),
      isActive: (e) => e.isActive('italic'),
    },
    {
      label: 'Underline',
      icon: Underline,
      run: (e) => e.chain().focus().toggleUnderline().run(),
      isActive: (e) => e.isActive('underline'),
    },
    {
      label: 'Strikethrough',
      icon: Strikethrough,
      run: (e) => e.chain().focus().toggleStrike().run(),
      isActive: (e) => e.isActive('strike'),
    },
    {
      label: 'Inline code',
      icon: Code,
      run: (e) => e.chain().focus().toggleCode().run(),
      isActive: (e) => e.isActive('code'),
    },
  ],
  [
    {
      label: 'Bullet list',
      icon: List,
      run: (e) => e.chain().focus().toggleBulletList().run(),
      isActive: (e) => e.isActive('bulletList'),
    },
    {
      label: 'Numbered list',
      icon: ListOrdered,
      run: (e) => e.chain().focus().toggleOrderedList().run(),
      isActive: (e) => e.isActive('orderedList'),
    },
    {
      label: 'Quote',
      icon: TextQuote,
      run: (e) => e.chain().focus().toggleBlockquote().run(),
      isActive: (e) => e.isActive('blockquote'),
    },
    {
      label: 'Code block',
      icon: SquareCode,
      run: (e) => e.chain().focus().toggleCodeBlock().run(),
      isActive: (e) => e.isActive('codeBlock'),
    },
  ],
];

const TOOLS = GROUPS.flat();

export function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      active: TOOLS.filter((tool) => tool.isActive?.(editor)).map((tool) => tool.label),
      disabled: TOOLS.filter((tool) => tool.isDisabled?.(editor)).map((tool) => tool.label),
    }),
  });

  return (
    <div role="toolbar" aria-label="Formatting" className="flex w-max items-center gap-0.5">
      {GROUPS.map((tools, i) => (
        <Fragment key={tools[0].label}>
          {i > 0 && <span aria-hidden className="mx-1.5 h-5 w-px bg-line" />}
          {tools.map(({ label, icon: Icon, run, isActive }) => {
            const active = state.active.includes(label);
            return (
              <button
                key={label}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={isActive ? active : undefined}
                disabled={state.disabled.includes(label)}
                onClick={() => run(editor)}
                className={
                  'flex size-9 cursor-pointer items-center justify-center rounded-md transition-colors disabled:cursor-default disabled:opacity-35 ' +
                  (active ? 'bg-marker' : 'enabled:hover:bg-desk')
                }
              >
                <Icon className="size-[18px]" aria-hidden />
              </button>
            );
          })}
        </Fragment>
      ))}
    </div>
  );
}
