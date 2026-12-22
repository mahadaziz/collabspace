import * as Y from 'yjs';

export type PreviewBlock = { kind: 'heading' | 'paragraph' | 'item'; text: string };

const MAX_BLOCKS = 8;

function textOf(node: Y.XmlElement): string {
  let text = '';
  for (const child of node.toArray()) {
    if (child instanceof Y.XmlText) {
      // toString() would include formatting as markup, so read the raw inserts.
      for (const op of child.toDelta() as { insert?: unknown }[]) {
        if (typeof op.insert === 'string') text += op.insert;
      }
    }
  }
  return text.trim();
}

function collect(node: Y.XmlElement, inList: boolean, blocks: PreviewBlock[]) {
  if (blocks.length >= MAX_BLOCKS) return;
  const text = textOf(node);
  if (text) {
    const kind = node.nodeName === 'heading' ? 'heading' : inList ? 'item' : 'paragraph';
    blocks.push({ kind, text });
  }
  for (const child of node.toArray()) {
    if (child instanceof Y.XmlElement) {
      collect(child, inList || node.nodeName === 'listItem', blocks);
    }
  }
}

/** The first few blocks of a stored Yjs snapshot, for the dashboard thumbnails. */
export function previewBlocks(content: Uint8Array): PreviewBlock[] {
  if (content.length === 0) return [];
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, new Uint8Array(content));
    const blocks: PreviewBlock[] = [];
    for (const node of doc.getXmlFragment('default').toArray()) {
      if (node instanceof Y.XmlElement) collect(node, false, blocks);
    }
    return blocks;
  } catch {
    // An unreadable snapshot shouldn't take the whole dashboard down.
    return [];
  } finally {
    doc.destroy();
  }
}
