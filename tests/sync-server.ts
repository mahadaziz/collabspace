import { fork } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import { encode } from 'next-auth/jwt';
import { WebSocket } from 'ws';
import { WebsocketProvider } from 'y-websocket';
import * as Y from 'yjs';
import { eventually } from './eventually';

type TokenOptions = { cookie?: string; secret?: string };

/** A session token like the one Auth.js stores in the browser's cookie. */
export function sessionToken(
  userId: string,
  { cookie = 'authjs.session-token', secret = process.env.AUTH_SECRET! }: TokenOptions = {},
) {
  return encode({ token: { userId }, salt: cookie, secret });
}

async function freePort(): Promise<number> {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  server.close();
  await once(server, 'close');
  return port;
}

// Windows can't send SIGTERM to a process, so this has the server raise it itself.
const STOP_ON_MESSAGE =
  'data:text/javascript,process.on("message", () => process.emit("SIGTERM", "SIGTERM"))';

export type SyncServer = Awaited<ReturnType<typeof startSyncServer>>;

/** Runs the real sync server as its own process, against the test database. */
export async function startSyncServer() {
  const port = await freePort();
  const url = `ws://127.0.0.1:${port}`;
  const child = fork('scripts/sync-server.mjs', {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port) },
    execArgv: ['--import', STOP_ON_MESSAGE],
    silent: true,
  });
  const exited = once(child, 'exit') as Promise<[code: number | null]>;
  let log = '';
  child.stdout?.on('data', (data) => (log += data));
  child.stderr?.on('data', (data) => (log += data));
  await eventually(() => {
    if (!log.includes('listening')) throw new Error(`The sync server didn't start.\n${log}`);
  });

  const providers: WebsocketProvider[] = [];

  return {
    log: () => log,

    /** Opens a document the way the editor does, and waits until it has loaded. */
    async open(documentId: string, userId: string, tokenOptions?: TokenOptions) {
      const ydoc = new Y.Doc();
      const provider = new WebsocketProvider(url, documentId, ydoc, {
        params: { token: await sessionToken(userId, tokenOptions) },
        WebSocketPolyfill: WebSocket as unknown as typeof globalThis.WebSocket,
        // Otherwise clients in the same process would sync without the server.
        disableBc: true,
      });
      providers.push(provider);
      const closeCodes: number[] = [];
      provider.on('connection-close', (event) => {
        if (event) closeCodes.push(event.code);
      });
      await synced(provider);
      return { ydoc, provider, closeCodes, body: ydoc.getText('body') };
    },

    /** Connects without the editor's code, and reports how the server ended it. */
    async knock(documentId: string, token?: string) {
      const query = token === undefined ? '' : `?token=${encodeURIComponent(token)}`;
      const ws = new WebSocket(`${url}/${documentId}${query}`);
      let messagesReceived = 0;
      ws.on('message', () => messagesReceived++);
      return new Promise<{ httpStatus: number } | { closeCode: number; messagesReceived: number }>(
        (resolve, reject) => {
          ws.on('unexpected-response', (_req, res) => resolve({ httpStatus: res.statusCode ?? 0 }));
          ws.on('close', (closeCode) => resolve({ closeCode, messagesReceived }));
          ws.on('error', reject);
        },
      );
    },

    /** Asks the server to stop, like a deploy does, and returns its exit code. */
    async stop() {
      if (child.exitCode === null) child.send('stop');
      const [code] = await exited;
      for (const provider of providers) provider.destroy();
      return code;
    },
  };
}

/** Waits until the client has everything the server knows about the document. */
export async function synced(provider: WebsocketProvider) {
  await eventually(() => {
    if (!provider.synced) throw new Error('The document did not load');
  });
}
