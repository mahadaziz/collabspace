import { describe, expect, test } from 'vitest';
import * as Y from 'yjs';
import { previewBlocks } from '@/lib/doc-preview';
import { cleanTitle, MAX_TITLE_LENGTH } from '@/lib/document-title';
import { formatRelativeTime } from '@/lib/relative-time';

describe('cleanTitle', () => {
  test('trims the title and cuts it to the maximum length', () => {
    expect(cleanTitle('  Meeting notes ')).toBe('Meeting notes');
    expect(cleanTitle('x'.repeat(500))).toHaveLength(MAX_TITLE_LENGTH);
  });

  test.each(['', '   ', 5, null, undefined, {}])('has nothing to store for %j', (value) => {
    expect(cleanTitle(value)).toBeNull();
  });
});

describe('previewBlocks', () => {
  const element = (name: string, ...children: (Y.XmlElement | Y.XmlText)[]) => {
    const node = new Y.XmlElement(name);
    node.insert(0, children);
    return node;
  };
  const snapshot = (...nodes: Y.XmlElement[]) => {
    const ydoc = new Y.Doc();
    ydoc.getXmlFragment('default').insert(0, nodes);
    return Y.encodeStateAsUpdate(ydoc);
  };
  const paragraph = (text: string) => element('paragraph', new Y.XmlText(text));

  test('lists headings, paragraphs and list items in order', () => {
    const content = snapshot(
      element('heading', new Y.XmlText('Plan')),
      paragraph('First'),
      element('bulletList', element('listItem', paragraph('Milk'))),
    );
    expect(previewBlocks(content)).toEqual([
      { kind: 'heading', text: 'Plan' },
      { kind: 'paragraph', text: 'First' },
      { kind: 'item', text: 'Milk' },
    ]);
  });

  test('leaves formatting and blank lines out', () => {
    const text = new Y.XmlText('plain bold');
    text.format(6, 4, { bold: true });
    expect(previewBlocks(snapshot(paragraph('  '), element('paragraph', text)))).toEqual([
      { kind: 'paragraph', text: 'plain bold' },
    ]);
  });

  test('shows nothing for an empty or unreadable snapshot', () => {
    expect(previewBlocks(new Uint8Array())).toEqual([]);
    expect(previewBlocks(Uint8Array.of(255, 1, 2, 3))).toEqual([]);
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  test.each([
    ['2026-06-15T11:59:30Z', 'just now'],
    ['2026-06-15T11:57:00Z', '3 minutes ago'],
    ['2026-06-15T10:00:00Z', '2 hours ago'],
    ['2026-06-14T10:00:00Z', 'yesterday'],
    ['2026-06-05T12:00:00Z', '10 days ago'],
    ['2026-03-10T12:00:00Z', 'on Mar 10, 2026'],
  ])('%s is %s', (date, expected) => {
    expect(formatRelativeTime(new Date(date), now)).toBe(expected);
  });
});
