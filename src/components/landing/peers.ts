import * as Y from 'yjs';
import {
  Awareness,
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
} from 'y-protocols/awareness';

export type Peer = { doc: Y.Doc; awareness: Awareness };

type AwarenessChange = { added: number[]; updated: number[]; removed: number[] };

export type PeerLink = {
  connect: () => void;
  disconnect: () => void;
  destroy: () => void;
};

export function createPeer(seed: Uint8Array): Peer {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, seed);
  return { doc, awareness: new Awareness(doc) };
}

export function destroyPeer({ doc, awareness }: Peer) {
  awareness.destroy();
  doc.destroy();
}

export function peersMatch(a: Peer, b: Peer): boolean {
  const read = (peer: Peer) => peer.doc.getXmlFragment('default').toString();
  return read(a) === read(b);
}

/**
 * Joins two peers in memory, the way the sync server joins two browsers:
 * document updates and awareness travel separately, and reconnecting exchanges
 * only what each side is missing. `onQueued` runs for every edit made while cut.
 */
export function linkPeers(a: Peer, b: Peer, onQueued: () => void): PeerLink {
  const link = Symbol('link');
  let connected = true;

  const relay = (from: Peer, to: Peer) => {
    const onUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin === link) return;
      if (connected) Y.applyUpdate(to.doc, update, link);
      else onQueued();
    };
    const onAwareness = ({ added, updated, removed }: AwarenessChange, origin: unknown) => {
      if (origin === link || !connected) return;
      const changed = [...added, ...updated, ...removed];
      applyAwarenessUpdate(to.awareness, encodeAwarenessUpdate(from.awareness, changed), link);
    };
    from.doc.on('update', onUpdate);
    from.awareness.on('update', onAwareness);
    return () => {
      from.doc.off('update', onUpdate);
      from.awareness.off('update', onAwareness);
    };
  };

  const stopAB = relay(a, b);
  const stopBA = relay(b, a);

  return {
    connect() {
      if (connected) return;
      connected = true;
      const missing = (from: Peer, to: Peer) =>
        Y.encodeStateAsUpdate(from.doc, Y.encodeStateVector(to.doc));
      const [forB, forA] = [missing(a, b), missing(b, a)];
      Y.applyUpdate(b.doc, forB, link);
      Y.applyUpdate(a.doc, forA, link);
      // Setting the local state again bumps its clock, so the other side accepts it.
      for (const { awareness } of [a, b]) awareness.setLocalState(awareness.getLocalState());
    },
    disconnect() {
      connected = false;
      removeAwarenessStates(a.awareness, [b.doc.clientID], link);
      removeAwarenessStates(b.awareness, [a.doc.clientID], link);
    },
    destroy() {
      stopAB();
      stopBA();
    },
  };
}
