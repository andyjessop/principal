# Principal

A Keel application: a React/Redux web client, a Cloudflare Worker and shared contracts. The Keel packages it uses are part of this repository.

Started from andyjessop/keel at `c3babbd5c8525bc5079baf78631e3474cc2eed8a` on `2026-12-11`.

```text
package.json          Application root: workspaces apps/*, packages/*
tsconfig.base.json    Shared TypeScript settings
biome.json            Shared Biome settings
AGENTS.md             Agent instructions
apps/web              @principal/web: the Keel client
apps/worker           @principal/worker: Cloudflare Worker (Hono), D1 and wrangler.jsonc
packages/contracts    @principal/contracts: shared, browser-safe Zod shapes
packages/keel-core      @keel/core
packages/keel-devtools  @keel/devtools
packages/keel-ds        @keel/ds
packages/keel-form      @keel/form
packages/keel-lint      @keel/lint
packages/keel-live      @keel/live
packages/keel-router    @keel/router
packages/keel-test      @keel/test
```

Every word a person reads in the web client is in `apps/web/src/copy.ts`.

## Working here

```sh
npm ci
npm run check            # lint, typecheck, test and build the app's three workspaces
npm run dev:worker       # the Worker, serving the built client and /api from one origin
```

Build the web client first (`npm run build -w apps/web`) so the Worker has assets to serve. `npm run dev` starts the Vite dev server for the client alone. `npm run dev:worker` applies the D1 migrations to a local database before it starts Wrangler.

## Sign-in

Created with `--with-auth`. People can sign up, sign in and sign out. The `session` module was copied from the Notes example into all three runtimes (`packages/contracts/src/session`, `apps/worker/src/modules/session` and `apps/web/src/modules/session`), together with its first D1 migration (the Better Auth tables, `apps/worker/migrations/d1/DB`). It is now this app's code: change it here, and read `apps/notes` in andyjessop/keel and the `keel-auth` skill for how the rest of an app builds on it. `apps/web/src/modules/home` is a placeholder first screen; replace it with the app's own. The Worker needs the secrets in `apps/worker/.dev.vars` (`npm run dev:vars -w @principal/worker` creates it with random values; `npm run dev:worker` does that for you).

This is its own npm project with its own `package-lock.json`; commit it. `packages/keel-*` is the app's code: nothing pins it to Keel, and `npm run check` does not run those packages' own tests, which live in andyjessop/keel. To bring in a later change from there, follow the `keel-maintain` skill, starting from the commit above.
