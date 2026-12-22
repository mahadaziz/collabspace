# Collabspace

A real-time document editor, like a small Google Docs. Several people can write in the same document at once, see each other's cursors, and keep typing through a dropped connection.

**Try it at [collabspace.dev](https://collabspace.dev).** The demo on the front page runs in your browser and needs no account.

![The front page demo. Two editors have been disconnected from each other and show different text, with a button to reconnect and merge them.](docs/demo.png)

## What it does

- **Live editing** with named cursors, selections and a list of who is in the document.
- **Offline edits that merge.** Changes made while disconnected are combined when the connection returns.
- **Sharing by invite link.** The owner can turn the link off or remove people, which also disconnects any tab they have open.
- **GitHub sign-in**, and a dashboard to preview, rename and delete your documents.

![A document open in the editor, with another person's cursor in the text and the Share button in the corner.](docs/editor.png)

## How it works

```mermaid
flowchart LR
  A["Your browser<br/>Tiptap + Yjs"] <-->|WebSocket| S["Sync server<br/>Node.js"]
  B["Everyone else<br/>Tiptap + Yjs"] <-->|WebSocket| S
  S -->|"snapshot after 10 s<br/>without edits"| P[(Postgres)]
  W["Next.js<br/>pages, sign-in, sharing"] --> P
```

Every browser holds a full copy of the document as a [Yjs](https://yjs.dev) CRDT. Edits travel as small updates that can be applied in any order and still give everyone the same result. The [sync server](scripts/sync-server.mjs) keeps open documents in memory and passes updates on.

Some decisions worth a look:

- **Text and cursors travel separately.** Document updates are saved. Cursors and names use Yjs awareness, which is never written to the database.
- **Saving waits for a pause.** A document is saved after 10 seconds without edits, not on every keystroke. Before a deploy stops the server, it closes its connections and saves everything still pending.
- **Access is checked more than once.** The server verifies the session token and the user's access before it sends any of a document. It checks again as the document changes, so removing someone takes effect in tabs they already have open.
- **The front page demo is the real thing.** It is two Tiptap editors on two Yjs documents, linked in memory instead of over a network.

## Built with

| Part           | Tools                                                          |
| -------------- | -------------------------------------------------------------- |
| App            | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4  |
| Editor         | Tiptap 3, Yjs                                                  |
| Sync server    | Node.js, `ws`, `@y/websocket-server`                           |
| Sign-in        | Auth.js with GitHub                                            |
| Data           | Postgres on Neon, Prisma                                       |
| Infrastructure | Docker, Caddy, AWS EC2, ECR and SSM, Terraform, GitHub Actions |

Every pull request runs lint, type checks, the tests and a build. A push to `main` runs them again, then builds two Docker images and rolls them out to EC2. GitHub Actions signs in to AWS with OIDC, so no AWS keys are stored. [DEPLOY.md](DEPLOY.md) covers the setup and its costs.

## Run it locally

You need Node.js 20.19+ or 22.13+, Docker, and a [GitHub OAuth app](https://github.com/settings/developers) with the callback URL `http://localhost:3000/api/auth/callback/github`.

```bash
npm install
cp .env.local.example .env    # then fill in AUTH_SECRET, AUTH_GITHUB_ID and AUTH_GITHUB_SECRET
npm run db:up                 # start Postgres in Docker
npx prisma migrate deploy     # create the tables
```

Then start the app and the sync server in two terminals:

```bash
npm run dev     # http://localhost:3000
npm run sync    # ws://localhost:1234
```

To see two people in one document, share it and open the invite link in another browser with a second GitHub account.

## Tests

```bash
npm run db:up   # the tests need Postgres
npm test
```

The [tests](tests) run the real sync server and connect to it with the same Yjs client as the editor. They check that edits merge after a dropped connection, that a document is saved after a pause and before the server stops, and that nobody can read or change a document they don't have access to. They use their own database, `collabspace_test`, and leave your documents alone.

| Command              | What it does                                       |
| -------------------- | -------------------------------------------------- |
| `npm run dev`        | Start the app                                      |
| `npm run sync`       | Start the sync server                              |
| `npm run build`      | Make a production build                            |
| `npm run lint`       | Run ESLint                                         |
| `npm test`           | Run the tests                                      |
| `npm run format`     | Format the code with Prettier                      |
| `npm run db:up`      | Start Postgres in Docker                           |
| `npm run db:migrate` | Create and apply a migration after a schema change |

## Current limits

- There is one sync server, and open documents live in its memory. Running several would need every connection for a document to reach the same one.
- Everyone invited can edit. There is no view-only access yet.
- Deleting a document is permanent. There is no trash to restore it from.
