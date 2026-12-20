# Fantastic Battles army editor

Unofficial roster builder for Fantastic Battles 1.2. It is a static React app that loads the rules catalog from the API. Armies are kept in the browser (localStorage and share URLs); the server can also persist validated army documents. It does not include the rulebook, PDFs, or the official spreadsheet.

## Workspace

This repository is an npm workspace with packages `client/`, `server/`, and `shared/`. Install dependencies once from the repository root:

```bash
npm install
```

Common root commands:

```bash
npm run dev
npm run dev:all
npm run build
npm run preview
npm test
npm run lint
npx tsc -b --pretty false
```

- `npm run dev` starts the Vite dev server for the editor.
- `npm run dev:all` starts that dev server and the API (`tsx server/src/server.ts`). If either process exits, the other stops.
- `npm run build` typechecks the workspaces, writes the client build to `client/dist`, and writes the server bundle to `server/dist/server.js`.
- `npm run preview` serves the client build.
- `npm test` runs the shared Vitest suite, the client Vitest suite, and the server `node:test` suite.
- `npm run lint` runs oxlint on `client`, `shared`, and `server`.

## Local development

### Client dev server

From the repository root:

```bash
npm run dev
```

Build only the client with `npm run build --workspace @fb/client`.

During development, the Vite `/api` proxy forwards requests to `http://localhost:3001`, so the editor can call the API on the same origin as the UI.

Client API base URL:

- With `VITE_API_URL` unset, requests use relative paths such as `/api/catalog`.
- With `VITE_API_URL` set (for example `https://api.example`), requests are prefixed with that origin.

`npm run dev` does not start the API. Use `npm run dev:all` to run both, or start the API in a second terminal (see below) while the dev server is running.

### API server

The server is bundled with **esbuild** into `server/dist/server.js` (Express stays external). Root `npm run build` produces that bundle. Build only the server with:

```bash
npm run build --workspace @fb/server
```

Start the bundled server from the repository root:

```bash
node server/dist/server.js
```

Environment variables:

| Variable | Role |
| --- | --- |
| `PORT` | Listen port. Unset defaults to **3001**. `PORT=0` binds an ephemeral port. |
| `ARMIES_FILE` | Path to the saved armies JSON file. Default: `server/data/armies.json`. |
| `CATALOG_FILE` | Path to the catalog JSON file. Default: `server/data/catalog.json`. |
| `CORS_ORIGIN` | Unset: API responses omit `Access-Control-Allow-Origin`. Set: that value is sent on API responses. |

## Catalog and armies

**`server/data/catalog.json` is the only catalog file in the repository.** The server reads it (or `CATALOG_FILE`) for `GET /api/catalog` and for validating saved armies. The editor loads the catalog with **`GET /api/catalog`** before showing profile, trait, relic, and strategy choices.

The editor **keeps the working army in the browser** (localStorage and the compressed `a` share query parameter). Editor flows do not require the armies API.

To persist a validated army on the server, use:

- **`POST /api/armies`** — create; returns `{ "id": "<uuid>" }`.
- **`GET /api/armies/:id`** — read the stored `ArmyDocument`.
- **`PUT /api/armies/:id`** — replace with another validated document.

Illegal documents are rejected before the armies file changes.

## GitHub Pages

1. Push this repo to GitHub.
2. In the repository, enable **Pages** with the source **GitHub Actions**.
3. Push to `main`. The **Deploy GitHub Pages** workflow builds from the **repository root** (`npm ci`, `npm test`, `npm run build` with `BASE_PATH=/<repo-name>/`) and uploads **`client/dist`**. It does not start Express.

If the site is a user/org page (`username.github.io`) instead of a project page, set `BASE_PATH=/` in the workflow.

## API on the Oracle VM

The **Deploy API** workflow (`.github/workflows/deploy-api.yml`) runs when `server/`, `shared/`, `deploy/`, or the root package manifests change on `main`. It tests, builds `server/dist/server.js`, prepares the VM, and copies that bundle, `catalog.json`, and a lockfile that depends only on Express to `/opt/fb-army-editor` over SSH. Saved armies stay in `/var/lib/fb-army-editor/armies.json`.

On each deploy, `deploy/bootstrap-api.sh` installs Node 22 and npm when either is missing, creates the install and data directories, writes `fb-api.service` with `User=` set to `ORACLE_USER` and `CORS_ORIGIN` from the repository variable, adds a sudoers rule for restarting that unit, and enables the service. Later deploys repeat those steps and leave `armies.json` in place.

GitHub repository secrets and variables:

| Name | Kind | Value |
| --- | --- | --- |
| `ORACLE_SSH_KEY` | Secret | Private deploy key (the `BEGIN … PRIVATE KEY` block). The matching public key goes in `~/.ssh/authorized_keys` on the VM. |
| `ORACLE_KNOWN_HOSTS` | Secret | `ssh-keyscan` output for the same host you store in `ORACLE_HOST`. |
| `ORACLE_HOST` | Secret | Public IP or DNS name. |
| `ORACLE_USER` | Secret | SSH user that owns `/opt/fb-army-editor` (Ubuntu images use `ubuntu`). |
| `CORS_ORIGIN` | Variable | GitHub Pages origin, for example `https://USER.github.io`. |

Before the first workflow run, the VM needs SSH, the deploy public key, and passwordless `sudo` for `ORACLE_USER`. The workflow uses `apt-get`, so the image should be Ubuntu. Caddy (or another proxy) terminates HTTPS and forwards to `127.0.0.1:3001`. Leave port 3001 closed in the Oracle security list.

## Stack

Vite, React, TypeScript, Tailwind, Zustand, Zod, Express 5, and a pure `shared` rules engine (`createEmptyArmy`, `resolveArmy`) that take a catalog document.

## Documentation

- [Army editor stack](docs/army-editor-stack.md) — original architecture plan, hosting model, catalog rules, and v1 checklist
