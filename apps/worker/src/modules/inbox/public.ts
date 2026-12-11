import { createRoute, type OpenAPIHono } from "@hono/zod-openapi";
import {
  credential,
  inbox,
  lookup,
  newConnection,
  question,
  reply,
} from "@principal/contracts/inbox";
import { and, asc, eq, isNull, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { z } from "zod";
import type { AppEnv } from "../../env.ts";
import { declaredProblem } from "../../problem.ts";
import { requireSession } from "../session/public.ts";
import { mcp } from "./mcp.ts";
import { issueToken, projection, tokenDigest } from "./operations.ts";
import { connections, requests } from "./schema.ts";

const json = <T extends z.ZodType>(
  schema: T,
): { "application/json": { schema: T } } => ({
  "application/json": { schema },
});
const write = [requireSession({ csrf: true })];
export function registerInbox(app: OpenAPIHono<AppEnv>): void {
  app.post("/api/mcp", mcp);
  app.openapi(
    createRoute({
      method: "get",
      path: "/api/inbox",
      middleware: [requireSession({ csrf: false })],
      responses: { 200: { description: "Owner inbox", content: json(inbox) } },
    }),
    async (c) => {
      const db = drizzle(c.env.DB);
      const [items, agents] = await db.batch([
        db
          .select(projection)
          .from(requests)
          .innerJoin(connections, eq(connections.id, requests.connectionId))
          .orderBy(
            sql`answer is not null`,
            asc(requests.createdAt),
            asc(requests.reference),
          ),
        db
          .select({
            id: connections.id,
            label: connections.label,
            revoked: connections.revoked,
          })
          .from(connections)
          .orderBy(asc(connections.label)),
      ]);
      return c.json(inbox.parse({ requests: items, connections: agents }), 200);
    },
  );
  app.openapi(
    createRoute({
      method: "post",
      path: "/api/connections",
      middleware: write,
      request: { body: { required: true, content: json(newConnection) } },
      responses: {
        200: {
          description: "Connection credential",
          content: json(credential),
        },
      },
    }),
    async (c) => {
      const { commandId: id, label } = c.req.valid("json");
      const db = drizzle(c.env.DB);
      const token = await issueToken(c.env.BETTER_AUTH_SECRET, id);
      const digest = await tokenDigest(token);
      await db
        .insert(connections)
        .values({ id, label, digest })
        .onConflictDoNothing();
      const row = await db
        .select()
        .from(connections)
        .where(eq(connections.id, id))
        .get();
      if (!row || row.revoked || row.label !== label || row.digest !== digest) {
        return declaredProblem(
          c,
          409,
          "connection_conflict",
          "Create a new connection to obtain a token.",
        );
      }
      return c.json(
        credential.parse({
          token,
          endpoint: new URL("/api/mcp", c.req.url).href,
        }),
        200,
      );
    },
  );
  app.openapi(
    createRoute({
      method: "delete",
      path: "/api/connections/{reference}",
      middleware: write,
      request: { params: lookup },
      responses: { 204: { description: "Connection revoked" } },
    }),
    async (c) => {
      await drizzle(c.env.DB)
        .update(connections)
        .set({ revoked: true })
        .where(eq(connections.id, c.req.valid("param").reference));
      return c.body(null, 204);
    },
  );
  app.openapi(
    createRoute({
      method: "post",
      path: "/api/requests/{reference}/answer",
      middleware: write,
      request: {
        params: lookup,
        body: { required: true, content: json(reply) },
      },
      responses: {
        200: { description: "Recorded answer", content: json(question) },
      },
    }),
    async (c) => {
      const db = drizzle(c.env.DB),
        { reference } = c.req.valid("param"),
        { answer } = c.req.valid("json");
      const [updated, rows] = await db.batch([
        db
          .update(requests)
          .set({ answer })
          .where(
            and(
              eq(requests.reference, reference),
              or(isNull(requests.answer), eq(requests.answer, answer)),
            ),
          )
          .returning({ id: requests.reference }),
        db
          .select(projection)
          .from(requests)
          .innerJoin(connections, eq(connections.id, requests.connectionId))
          .where(eq(requests.reference, reference)),
      ]);
      if (!rows[0]) {
        return declaredProblem(
          c,
          404,
          "missing",
          "The request could not be found.",
        );
      }
      if (!updated.length) {
        return declaredProblem(
          c,
          409,
          "already_answered",
          "An answer has already been recorded.",
        );
      }
      return c.json(question.parse(rows[0]), 200);
    },
  );
}
