# Principal agent instructions

Started from andyjessop/keel at `c3babbd5c8525bc5079baf78631e3474cc2eed8a` on `2026-12-11`.

This is a Keel application. Before any task, load the `keel` skill and follow it. It is installed with the other Keel skills (https://app.skillfiles.dev/dashboard/public/5ee8e72d-2192-40ff-b3bd-89ea2b5e688e), or is `skill://global/keel/SKILL.md` in a Skillfiles library.

This app owns its Keel code. The `@keel/*` packages in `packages/keel-*` are this repository's own code: change them here like any other. The skills describe current Keel; where this app's code differs from them, the app's code wins.

- `apps/web` is the Keel client (React, Redux, `@keel/*`). `apps/worker` is the Cloudflare Worker (Hono, with a D1 database) that serves the built client and the `/api` routes from one origin. `packages/contracts` holds the browser-safe Zod shapes both import. The Worker already has the request id, problem responses, the database helpers and the integration-test harness (`apps/worker/src/testing`); `apps/starter/README.md` in andyjessop/keel lists them, and a feature builds on them instead of rewriting them.
- The web client and the Worker never import each other. Both import `packages/contracts` through its package subpaths. `keel-lint` enforces this in each workspace's `lint` script.
- Every word a person reads in the web client lives in `apps/web/src/copy.ts` (rule K-28). Components, Redux messages, requirements and `router.ts` titles import `copy` and say `copy.<area>.<key>`, where an area is a module or a root concern. A sentence that needs a number or a name is a small function. Wire values, error codes, route names, ids and class names stay in code. `keel-lint` catches words written in a component or a route title; a Redux or requirements message is for review.
- Run `npm run check` at this root before saying a change is done. It lints, typechecks, tests and builds every workspace.
- Sign-in is the `session` module, copied from Keel's Notes example in all three runtimes. Routes that need a person use `requireSession`; the actor it sets is the only caller identity a handler trusts. The `keel-auth` skill says how the rest of an app builds on it.

## What this app is

Not written yet. Replace this paragraph with what Principal is for and the first journey a person can complete in it, and link the planning record for that journey. When the first feature lands, add a "Where the first feature lives" paragraph that names it, as the modules in `apps/web/src/modules`, `packages/contracts/src` and `apps/worker/src/modules` do.
