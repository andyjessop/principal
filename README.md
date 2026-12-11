# Principal

Principal gives one person an inbox for questions from their agents. An agent can disconnect as soon as it has a request reference. A later session using the same connection can retrieve the owner’s answer.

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

## Claim the installation

Open the local address printed by Wrangler and choose **Create an account**. Enter the installation’s `SETUP_SECRET` from the locally generated `apps/worker/.dev.vars`, your name, email and a password. The first successful claim closes registration. Subsequent visits use email and password. Keep the local secrets file private.

## Connect an agent and answer its first question

1. In **Agent connections**, enter a recognisable name and choose **Create connection**. Copy the endpoint and bearer token to your MCP client. Use Streamable HTTP and send the token in the HTTP `Authorization` header as `Bearer <token>`. Give each agent its own connection.
2. Call `submit_question` with the following arguments. Save the returned `reference`. If the reply is lost, send the same arguments with the same retry reference. Reusing the reference with different content returns an error.
3. You can now close the client. Open **Inbox**, choose **Refresh** or wait for the next refresh, and read the question and its source. Enter your answer and choose **Send answer**. The question moves to **Answered**.
4. Start a fresh MCP session with the same token. Call `get_request` with `{"reference":"<returned reference>"}`. The result includes the original question, its status and your answer. A different connection cannot read it. **Revoke** ends that connection’s access and preserves the owner’s history.

```json
{
  "retryReference": "release-window-1",
  "title": "Release window",
  "question": "Which morning should we schedule the release for?"
}
```

## Run the acceptance test

```sh
npx playwright install chromium
npm run test:journey
```

The test builds the browser client and starts its own local Worker and empty D1 database. It claims the installation, signs out and in, creates two connections through the browser, and uses the official MCP TypeScript SDK for submission, retry, reconnection and retrieval. The test removes its database afterwards. It can run alongside your installation.

The first slice covers questions and text answers. The [first journey](docs/first-journey.md) records its scope and storage decisions.
