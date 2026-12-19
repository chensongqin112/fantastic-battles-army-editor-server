# Fantastic Battles army list server

Add a Node.js and Express API that stores army lists, in this repository. The React editor already builds an `ArmyDocument`. This phase keeps that editor, moves the shared rules into a workspace package, and adds the API beside it.

The catalog file lives only on the server. The editor loads it from `GET /api/catalog` and passes that document into the shared rules. The repository is one git repository and is already a Vite React app. This phase turns it into npm workspaces: `client/`, `server/`, and `shared/`. GitHub Pages keeps publishing the client build. Express is a second process.

## Stack

- Root `package.json` uses npm workspaces for `client`, `server`, and `shared`, and is `"type": "module"`. One `package-lock.json` stays at the repository root. `npm test` from the root runs the shared Vitest suite, the client Vitest suite, and the server `node:test` suite. It passes after the first task and after every later task
- `shared` holds the rules code: the current `src/domain` modules and the Vitest files that cover them. The client and the server import that package. The Zod `ArmyDocument` schema stays. Shared code does not import or embed `catalog.json`. `resolveArmy`, `createEmptyArmy`, and the catalog lookups take a `Catalog` argument
- The only `catalog.json` in the repository is `server/data/catalog.json`, moved from `src/data/catalog.json` with its contents unchanged. `CATALOG_FILE` overrides that path. The server reads it from disk for `GET /api/catalog` and for army validation. The esbuild bundle does not embed it
- `client` holds the current Vite app: UI, Zustand store, localStorage and share-URL codec, Tailwind, and the client Vitest files. `HashRouter` stays. The editor still persists with localStorage key `fb-army-editor-v1` and share parameter `a`. It loads the catalog with `GET /api/catalog` and does not bundle a catalog file
- Tests live in `shared/tests/`, `client/tests/`, and `server/tests/`. No test file lives under a `src/` directory. Shared and client tests use Vitest. Server tests use `node:test` and run as TypeScript through `tsx`. Shared tests read `server/data/catalog.json` and pass that value into the rules
- `.gitignore`, the root test script, and the root `tsconfig` are asserted once, in the server `node:test` suite. Client tests cover the client. Do not require a test that `package-lock.json` exists
- Server: Node.js and Express 5 or newer. `server/package.json` depends on `express` at major version 5 or above. `createApp` returns an Express application and receives the dependencies object. Routes are Express routers. JSON bodies are parsed with `express.json()`. `GET /api/armies/:id` and `PUT /api/armies/:id` use a path parameter
- One `HttpError` class is the only request-failure type. It extends `Error`, carries `status` and `message`, and does not import Express. The store and the army routes throw it for a failed request. They do not throw a different error class for a failed request
- `createDependencies` is the composition root. A call with no argument builds the JSON file store and reads the catalog file. A call with `{ store, catalog }` uses each override it is given. `createApp`, the routers, and the error middleware each take this object. `server.ts` calls `createDependencies` once and passes the result to `createApp`. Do not add a dependency-injection package, decorators, or a global lookup by string name
- Shared and client TypeScript keep the current `.ts` import specifiers. `tsc` does not emit the server, because those specifiers require `noEmit`. `esbuild` bundles `server/src/server.ts` and the `shared` package into `server/dist/server.js`, leaves `express` external, and does not emit `.d.ts` files. `node server/dist/server.js` from the repository root is the start command. `PORT` unset uses 3001. `PORT=0` binds an ephemeral port. On listen, write `listening <port>` to stdout
- A root `tsconfig.json` references the client, server, and shared projects. `npx tsc -b --pretty false` from the repository root exits 0
- The Vite dev server proxies `/api` to `http://localhost:3001`. `VITE_API_URL` unset makes client API requests relative (`/api/catalog`). `VITE_API_URL` set prefixes those requests with that origin. `CORS_ORIGIN` unset sends no `Access-Control-Allow-Origin` header. `CORS_ORIGIN` set sends that origin on API responses
- The Pages workflow still builds the client with `BASE_PATH` and uploads `client/dist`. It does not start Express
- TypeScript and JSON use 4-space indent, matching `.editorconfig`. Comment a constraint or intent the code does not show, in one line. Do not comment obvious code
- `npm run lint` from the root runs oxlint and passes after the first task and after every later task

## Comments

These constraints each have one single-line comment in the source that owns them. The comment text is the sentence below.

- On the dependencies module: `Composition root. Routes receive this object.`
- On the JSON army store: `JSON file of saved armies. The browser copy stays in the editor.`
- On the catalog file reader: `The only catalog file. The editor loads this document from the API.`
- On listen: `Unset PORT is 3001. PORT=0 binds an ephemeral port.`

The task that adds each owning source also adds the `node:test` assertion for that comment. Earlier tasks do not assert a comment whose source does not exist yet.

## Army document

`shared` owns the army document. The schema module already defines `ArmyDocument`: `schemaVersion` 1, `catalogVersion`, `name`, `pointsLimit`, `racialTropeId`, `strategyIds`, and `entries`. `parseArmyDocument` accepts a document. `safeParseArmyDocument` returns null for an invalid one. `resolveArmy` returns `issues`, and an issue has `level` `error` or `warning`.

The server uses those functions with the catalog it read from `server/data/catalog.json`. A route does not redeclare the field list or the points rules. This phase does not change the schema fields or the catalog contents. `resolveArmy` and `createEmptyArmy` gain a `Catalog` argument and stop reading a bundled catalog.

## Persistence

Saved armies are one JSON object, `{ "armies": [ { "id", "army" } ] }`, at `server/data/armies.json`, resolved from the repository root. `army` is an `ArmyDocument`. `id` is not a field of that document. `ARMIES_FILE` overrides the path. Tests that write set `ARMIES_FILE` to a temporary file.

Ship `server/data/armies.json` as `{ "armies": [] }`.

The JSON file store is the only code that reads and writes `armies.json`. `get` returns the record or no record. `insert` stores a new record and chooses `id` with `node:crypto` `randomUUID`. `replace` replaces the `army` at an existing `id`. The store does not call `parseArmyDocument` or `resolveArmy`, and it does not decide whether an army is legal. It does not read or write `catalog.json`.

## Behavior

There is no login and no user record. Every JSON response uses `Content-Type: application/json`. Error bodies are `{ "error": "<message>" }`. One error middleware writes those bodies from `HttpError`. A JSON parse failure is 400 `{ "error": "invalid json" }`. A thrown value that is not `HttpError` is 500 `{ "error": "internal error" }`.

`GET /api/catalog` returns 200 and the catalog document from `CATALOG_FILE`, or from `server/data/catalog.json` when that variable is unset. The body includes `"version": "1.2"`. The armies file is unchanged.

The army router calls `parseArmyDocument` and then `resolveArmy` with the server catalog before `insert` or `replace`. `safeParseArmyDocument` returning null is 400 `{ "error": "invalid army" }`, and the armies file is unchanged. Any `resolveArmy` issue with `level` `error` is 422 `{ "error": "invalid army", "issues": ["<message>", ...] }`, using those error messages in the order `resolveArmy` returned them. Warning issues do not reject the army. The armies file is unchanged on 422.

- `POST /api/armies` with a legal `ArmyDocument` returns 201 and `{ "id": "<uuid>" }`. The id is 8-4-4-4-12 lowercase hex. A second post of the same document returns a different id. `createEmptyArmy(catalog)` from `shared`, using the server catalog, is a legal body. A body that sets `pointsLimit` to 0 on that army returns 422, and the armies file is unchanged
- `GET /api/armies/:id` returns 200 and the stored `ArmyDocument`. An unknown id returns 404 `{ "error": "not found" }`
- `PUT /api/armies/:id` with a legal `ArmyDocument` returns 200 and that document, and `GET` returns the replacement. An unknown id returns 404 `{ "error": "not found" }`, and the armies file is unchanged. An illegal body on a known id returns 400 or 422 as above, and the stored document is unchanged

The editor requests `GET /api/catalog` through `loadCatalog` before it shows profile, trait, relic, or strategy choices. While that request is in flight, and when it fails, those choices stay unrendered. A fetched catalog is passed into the shared rules. The editor keeps saving the army in localStorage and sharing it with the compressed `a` query parameter. No editor control calls `/api/armies`.

A client Vitest test calls `loadCatalog` with a stubbed `fetch`. With `VITE_API_URL` unset, the request URL is `/api/catalog`. With `VITE_API_URL` set, the request URL is that origin plus `/api/catalog`. A server test finds `catalog.json` only at `server/data/catalog.json`.

`esbuild` writes `server/dist/server.js`. `node server/dist/server.js` from the repository root listens. A request to the bundled server still reads the catalog from disk.

## Documentation

`README.md` includes workspace install, `npm test`, `npm run lint`, `npx tsc -b --pretty false`, the client dev server, the Vite `/api` proxy, `VITE_API_URL`, `CORS_ORIGIN`, the esbuild server bundle, `node server/dist/server.js`, `PORT`, `ARMIES_FILE`, and `CATALOG_FILE`. It states that `server/data/catalog.json` is the only catalog, that the editor loads it from `GET /api/catalog`, that the editor still stores armies in the browser, and that `POST`, `GET`, and `PUT /api/armies` save a validated army on the server.

The Pages workflow builds from the repository root and uploads `client/dist`.

## Planner

Task ids are `FB-0001` onward, four digits. `dependsOn` uses those ids. One behavior change per task. The repository already has the Vite app, `package-lock.json`, `.gitignore`, and a root `tsconfig.json`. Do not treat it as an empty repository.

- `FB-0001` moves the app into the three workspaces. Domain sources and their Vitest files go to `shared`. The Vite app and the codec Vitest file go to `client`. `catalog.json` goes to `server/data/catalog.json` and nowhere else. Shared rules take a `Catalog` argument, and their tests read that file. The editor compiles against a catalog value it does not yet fetch. `server/` exists as a package whose test script exits 0. Root `npm test`, `npm run lint`, and `npx tsc -b --pretty false` pass. The current resolve, print-reference, and codec tests still pass from `shared/tests` and `client/tests`. This task updates the Pages workflow to upload `client/dist`. It does not add Express, the army file, or the proxy. `.gitignore`, `package.json`, the lockfile, the root `tsconfig`, and the workflow are in its scope. `.gitignore` ignores `node_modules/`, `coverage/`, and `server/dist/`
- `HttpError` is its own task. It does not add the store, Express, or routes
- The JSON army store is its own task, after `HttpError`. It implements `get`, `insert`, and `replace`. It does not validate an army, read the catalog, or add routes. A failed request throws `HttpError`
- The Express shell is its own task, after the store task and the `HttpError` task. It adds `express` 5 or newer, `express.json()`, the error middleware, `createDependencies`, `createApp`, and `server.ts`. `express` and the lockfile are in its scope. It does not register `/api/catalog`, `POST /api/armies`, `GET /api/armies/:id`, or `PUT /api/armies/:id`
- The catalog route is its own task, after the shell task. It reads `CATALOG_FILE` from disk, adds `catalog` to the dependencies object, and registers `GET /api/catalog`. It includes the catalog comment and the test that the repository contains one `catalog.json`. It does not add the army routes or change catalog contents
- `POST`, `GET`, and `PUT` for armies are three tasks, after the catalog task. Each task adds one handler. The router receives the dependencies object. The handler uses `parseArmyDocument` and `resolveArmy` from `shared` with the server catalog, and does not read either JSON file itself
- The server bundle task runs `esbuild` and starts `node server/dist/server.js`. It does not run `server.ts`, does not emit `.d.ts` files, and does not embed `catalog.json`. `esbuild` and the lockfile are in its scope
- The Vite proxy is its own task, after `FB-0001`. It changes the client Vite config. It does not fetch the catalog
- The editor catalog load is its own task, after the catalog route task and the proxy task. It adds `loadCatalog` and uses the fetched catalog in the editor. It does not call `/api/armies`
- The README task is last. It depends on the bundle task and the editor catalog load task
- The task that adds the dependencies module, the JSON army store, the catalog reader, or server listen includes that task's single-line comment and the test that reads it. A comment is not its own task
- Do not add a schema task or a rules-math task. Do not add a task that saves an army from the editor. Do not add a second assertion of `.gitignore`, the root test script, or the root `tsconfig`. Do not add tasks for work listed under Out of scope

## Out of scope

- Accounts, passwords, sessions, and authorization
- Listing every saved army, and deleting an army
- Express serving the client build
- MongoDB, PostgreSQL, SQLite, and any database driver
- A dependency-injection package, decorators, and a global lookup by string name
- Emitting `.d.ts` files
- Changes to catalog contents, points math, or the editor's localStorage and share-URL behavior
- `docs/army-editor-stack.md` and `PROMPTS.md`
