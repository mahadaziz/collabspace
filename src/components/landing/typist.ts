import * as Y from 'yjs';
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate } from 'y-protocols/awareness';
import type { Peer } from './peers';

export type DemoUser = { name: string; color: string };

function textAt(doc: Y.Doc, path: readonly number[]): Y.XmlText | null {
  let node: Y.XmlFragment | Y.XmlElement = doc.getXmlFragment('default');
  for (const index of path) {
    const child: unknown = node.get(index);
    if (!(child instanceof Y.XmlElement)) return null;
    node = child;
  }
  const first: unknown = node.length > 0 ? node.get(0) : null;
  if (first instanceof Y.XmlText) return first;
  if (node.length > 0) return null;
  const text = new Y.XmlText();
  node.insert(0, [text]);
  return text;
}

/**
 * Types into a peer's document and shows a caret while doing it. The caret is
 * its own awareness client: an unfocused editor clears the cursor on its own.
 */
export class Typist {
  private readonly caret: Awareness;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private queue: string[] = [];
  private path: readonly number[] = [];

  constructor(
    private readonly peer: Peer,
    private readonly user: DemoUser,
    private readonly viewers: () => Peer[],
  ) {
    this.caret = new Awareness(new Y.Doc());
    this.caret.setLocalState(null);
  }

  type(path: readonly number[], text: string, delay = 0) {
    clearTimeout(this.timer);
    this.queue = Array.from(text);
    this.path = path;
    const step = () => {
      const target = textAt(this.peer.doc, path);
      const char = this.queue.shift();
      if (!target || char === undefined) return;
      target.insert(target.length, char);
      const position = Y.relativePositionToJSON(
        Y.createRelativePositionFromTypeIndex(target, target.length),
      ) as unknown;
      this.caret.setLocalState({ user: this.user, cursor: { anchor: position, head: position } });
      this.broadcast();
      this.timer = setTimeout(step, char === ' ' ? 90 : 45 + Math.random() * 60);
    };
    this.timer = setTimeout(step, delay);
  }

  /** Types whatever is left at once, so a sentence is never cut off halfway. */
  finish() {
    const rest = this.queue.join('');
    const target = rest ? textAt(this.peer.doc, this.path) : null;
    target?.insert(target.length, rest);
    this.stop();
  }

  /** Stops typing and takes the caret away. */
  stop() {
    clearTimeout(this.timer);
    this.queue = [];
    if (this.caret.getLocalState() === null) return;
    this.caret.setLocalState(null);
    this.broadcast();
  }

  /** Shows the caret to whoever can currently see it. */
  broadcast() {
    const update = encodeAwarenessUpdate(this.caret, [this.caret.clientID]);
    for (const viewer of this.viewers()) applyAwarenessUpdate(viewer.awareness, update, this);
  }

  destroy() {
    this.stop();
    this.caret.destroy();
    this.caret.doc.destroy();
  }
}
