import * as Y from 'yjs';

export const SEED = {
  heading: 'Spring offsite',
  paragraph: 'Two days away from our desks to plan the next release.',
  items: ['Thursday: demos and a long lunch', 'Friday: pick the three things we ship next'],
};

/** Paths are child indexes from the document root to the paragraph being typed in. */
export const PARAGRAPH = [1];
export const LAST_ITEM = [2, 2, 0];

function element(name: string, text?: string): Y.XmlElement {
  const node = new Y.XmlElement(name);
  if (text) node.insert(0, [new Y.XmlText(text)]);
  return node;
}

/** One update that both screens start from, so they share the same history. */
export function createSeed(): Uint8Array {
  const doc = new Y.Doc();
  const heading = new Y.XmlElement<{ level: number }>('heading');
  heading.setAttribute('level', 2);
  heading.insert(0, [new Y.XmlText(SEED.heading)]);

  const list = element('bulletList');
  // The last item is left empty for the demo to fill in.
  list.insert(
    0,
    [...SEED.items, undefined].map((text) => {
      const item = element('listItem');
      item.insert(0, [element('paragraph', text)]);
      return item;
    }),
  );

  doc
    .getXmlFragment('default')
    .insert(0, [heading as Y.XmlElement, element('paragraph', SEED.paragraph), list]);
  const update = Y.encodeStateAsUpdate(doc);
  doc.destroy();
  return update;
}
