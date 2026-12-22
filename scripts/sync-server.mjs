#!/usr/bin/env node
import http from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { WebSocketServer } from 'ws';
import * as Y from 'yjs';
import { docs, setupWSConnection, setContentInitializor, getYDoc } from '@y/websocket-server/utils';
import { PrismaClient } from '@prisma/client';
import { decode } from 'next-auth/jwt';

const PORT = Number(process.env.PORT ?? 1234);
const HOST = process.env.HOST ?? 'localhost';
const DEBOUNCE_MS = 10_000;
const ACCESS_CHECK_MS = 5_000;
// Docker kills the process 10 s after asking it to stop.
const SHUTDOWN_LIMIT_MS = 8_000;
const DRAIN_LIMIT_MS = 2_000;
// Our own message types. Keep them in step with
// src/components/editor/useCollabConnection.ts. The Yjs protocol uses 0 to 3.
// Sent by the owner's browser after removing someone.
const MESSAGE_ACCESS_CHANGED = 100;
// Sent by a browser after renaming the document, and passed on to the others.
const MESSAGE_RENAMED = 101;
// Auth.js salts each token with the name of its cookie, which gains the
// __Secure- prefix when the site is served over HTTPS.
const SESSION_COOKIE_NAMES = ['authjs.session-token', '__Secure-authjs.session-token'];
const AUTH_SECRET = process.env.AUTH_SECRET;

if (!AUTH_SECRET) {
  console.error('[sync] AUTH_SECRET is required to verify session tokens');
  process.exit(1);
}

const prisma = new PrismaClient();
const debounceTimers = new Map();
// Documents with edits that aren't in Postgres yet, by name, and the saves
// that are running now. Shutdown uses both to make sure nothing is left behind.
const unsaved = new Map();
const runningSaves = new Set();
let shuttingDown = false;

async function verifyToken(token) {
  for (const salt of SESSION_COOKIE_NAMES) {
    try {
      return await decode({ token, secret: AUTH_SECRET, salt });
    } catch {
      // Not made with this cookie name, or not valid at all. Try the next one.
    }
  }
  return null;
}

async function writeSnapshot(docName, ydoc) {
  const update = Y.encodeStateAsUpdate(ydoc);
  const content = Buffer.from(update);
  // Cleared before the write, so an edit made during it marks the document again.
  unsaved.delete(docName);
  try {
    // Matches nothing if the document was deleted while it was open. That isn't
    // a failure: there is nothing left to save, now or at shutdown.
    const { count } = await prisma.document.updateMany({
      where: { id: docName },
      data: { content },
    });
    console.log(
      count === 0
        ? `[sync] ${docName} was deleted, so there is nothing to save`
        : `[sync] snapshotted ${docName} (${content.length} bytes)`,
    );
  } catch (err) {
    unsaved.set(docName, ydoc);
    console.error(`[sync] snapshot failed for ${docName}:`, err);
  }
}

function persistDoc(docName, ydoc) {
  const save = writeSnapshot(docName, ydoc).finally(() => runningSaves.delete(save));
  runningSaves.add(save);
  return save;
}

function scheduleSnapshot(docName, ydoc) {
  unsaved.set(docName, ydoc);
  clearTimeout(debounceTimers.get(docName));
  debounceTimers.set(
    docName,
    setTimeout(() => {
      debounceTimers.delete(docName);
      persistDoc(docName, ydoc);
    }, DEBOUNCE_MS),
  );
}

// setContentInitializor produces a promise stored on doc.whenInitialized.
// It is *not* awaited automatically by setupWSConnection — we await it
// ourselves in the connection handler before letting the sync handshake run,
// to avoid the race where sync step 1 ships an empty doc to the client.
setContentInitializor(async (ydoc) => {
  const docName = ydoc.name;
  const row = await prisma.document.findUnique({ where: { id: docName } }).catch((err) => {
    // Forget the document so the next connection tries again. Otherwise every
    // later connection would be handed this same failed load.
    docs.delete(docName);
    ydoc.destroy();
    throw err;
  });
  if (row?.content && row.content.length > 0) {
    Y.applyUpdate(ydoc, new Uint8Array(row.content));
    console.log(`[sync] loaded ${docName} (${row.content.length} bytes)`);
  } else {
    console.log(`[sync] no snapshot for ${docName}, starting empty`);
  }
  ydoc.on('update', () => {
    scheduleSnapshot(docName, ydoc);
    checkAccess(docName, ydoc);
  });
});

// Access is checked when someone connects, but they can be removed, or the
// document deleted, while they have it open. Check again whenever it changes, at
// most once per interval, so that nobody without access keeps reading or
// writing. An idle document makes no queries, which lets the database go to sleep.
const accessChecks = new Map();

function checkAccess(docName, ydoc) {
  if (accessChecks.has(docName)) {
    accessChecks.set(docName, true);
    return;
  }
  accessChecks.set(docName, false);
  closeRemovedConnections(docName, ydoc).catch((err) =>
    console.error(`[sync] access check failed for ${docName}:`, err),
  );
  setTimeout(() => {
    const changedSince = accessChecks.get(docName);
    accessChecks.delete(docName);
    if (changedSince) checkAccess(docName, ydoc);
  }, ACCESS_CHECK_MS);
}

async function closeRemovedConnections(docName, ydoc) {
  const conns = [...ydoc.conns.keys()];
  const collaborators = await prisma.documentCollaborator.findMany({
    where: { documentId: docName },
    select: { userId: true },
  });
  const allowed = new Set(collaborators.map(({ userId }) => userId));
  for (const conn of conns) {
    if (allowed.has(authorizedUsers.get(conn))) continue;
    // Closing waits for the client to agree, so stop listening to it right away.
    conn.removeAllListeners('message');
    conn.close(4001, 'Forbidden');
  }
}

function rejectHttp(socket, status, reason) {
  socket.write(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
}

const httpServer = http.createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('ok');
});

const wss = new WebSocketServer({ noServer: true });

// The user behind each connection that has access. It lets us tell the
// connection handler whether to immediately close with a WS-level 4001
// (authenticated user, no access to this doc) or proceed with the sync handshake.
const authorizedUsers = new WeakMap();

wss.on('connection', async (conn, req) => {
  if (!authorizedUsers.has(conn)) {
    conn.close(4001, 'Forbidden');
    return;
  }
  const docName = (req.url || '').slice(1).split('?')[0];
  const doc = getYDoc(docName, true);
  await doc.whenInitialized;
  setupWSConnection(conn, req);
  conn.on('message', (data) => {
    const type = new Uint8Array(data)[0];
    if (type === MESSAGE_ACCESS_CHANGED) checkAccess(docName, doc);
    if (type === MESSAGE_RENAMED) {
      for (const other of doc.conns.keys()) {
        if (other !== conn) other.send(Uint8Array.of(MESSAGE_RENAMED));
      }
    }
  });
});

httpServer.on('upgrade', async (req, socket, head) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const documentId = decodeURIComponent(url.pathname.slice(1));
    const token = url.searchParams.get('token');

    if (!documentId || !token) {
      rejectHttp(socket, 401, 'Unauthorized');
      return;
    }

    const payload = await verifyToken(token);

    if (!payload || typeof payload.userId !== 'string') {
      rejectHttp(socket, 401, 'Unauthorized');
      return;
    }

    const access = await prisma.documentCollaborator.findUnique({
      where: { userId_documentId: { userId: payload.userId, documentId } },
    });

    // Load the document before completing the upgrade. The client sends its
    // first sync message as soon as the socket opens, and it would be lost if
    // we were still waiting for Postgres with no message listener attached.
    if (access) await getYDoc(documentId, true).whenInitialized;

    // The browser keeps retrying, and reaches the next server once it is up.
    if (shuttingDown) {
      rejectHttp(socket, 503, 'Service Unavailable');
      return;
    }

    // Per spec, signal lack of access via WS close code 4001 (post-handshake).
    // We complete the upgrade and let the connection handler close it.
    wss.handleUpgrade(req, socket, head, (ws) => {
      if (access) authorizedUsers.set(ws, payload.userId);
      wss.emit('connection', ws, req);
    });
  } catch (err) {
    console.error('[sync] upgrade error:', err);
    try {
      rejectHttp(socket, 401, 'Unauthorized');
    } catch {
      // socket may already be destroyed
    }
  }
});

// Closes every connection and waits for the browsers to confirm. Edits they
// sent before confirming still arrive, so documents are final after this.
async function drainConnections() {
  const closed = [...wss.clients].map((conn) => {
    const done = new Promise((resolve) => conn.once('close', resolve));
    conn.close(1012, 'Service Restart');
    return done;
  });
  await Promise.race([Promise.all(closed), sleep(DRAIN_LIMIT_MS)]);
  for (const conn of wss.clients) conn.terminate();
}

async function shutdown(signal) {
  // Ctrl+C can deliver the signal twice. The time limit covers a stuck shutdown.
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[sync] ${signal} — shutting down`);
  setTimeout(() => {
    console.error('[sync] ran out of time to save every document');
    process.exit(1);
  }, SHUTDOWN_LIMIT_MS);

  httpServer.close();
  await drainConnections();
  for (const t of debounceTimers.values()) clearTimeout(t);
  // Let running saves finish first, so an older one can't land on top of a newer one.
  await Promise.all(runningSaves);
  while (unsaved.size > 0) {
    await Promise.all([...unsaved].map(([docName, ydoc]) => persistDoc(docName, ydoc)));
    if (unsaved.size > 0) await sleep(500);
  }

  await prisma.$disconnect();
  console.log('[sync] stopped with every document saved');
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

httpServer.listen(PORT, HOST, () => {
  console.log(`[sync] listening on ws://${HOST}:${PORT}`);
});
