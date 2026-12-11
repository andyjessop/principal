import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ask, lookup, question } from "@principal/contracts/inbox";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Context } from "hono";
import type { AppEnv } from "../../env.ts";
import { problem } from "../../problem.ts";
import { Refusal, retrieve, submit, tokenDigest } from "./operations.ts";
import { connections } from "./schema.ts";

export async function mcp(c: Context<AppEnv>): Promise<Response> {
  const token = /^Bearer (pc_[0-9a-f]{64})$/i.exec(
    c.req.header("authorization") ?? "",
  )?.[1];
  const db = drizzle(c.env.DB);
  const digest = token ? await tokenDigest(token) : "";
  const active =
    token &&
    (await db
      .select({ id: connections.id })
      .from(connections)
      .where(
        and(eq(connections.digest, digest), eq(connections.revoked, false)),
      )
      .get());
  if (!active) {
    const response = problem(
      c,
      401,
      "unauthenticated",
      "Supply an active connection token.",
    );
    response.headers.set("www-authenticate", 'Bearer realm="principal"');
    return response;
  }
  const server = new McpServer({ name: "principal", version: "0.1.0" });
  async function result(
    operation: ReturnType<typeof retrieve>,
  ): Promise<CallToolResult> {
    try {
      const value = await operation;
      return {
        structuredContent: value,
        content: [{ type: "text" as const, text: JSON.stringify(value) }],
      };
    } catch (error) {
      return {
        isError: true,
        content: [
          {
            type: "text" as const,
            text:
              error instanceof Refusal
                ? error.message
                : "The request could not be completed.",
          },
        ],
      };
    }
  }
  server.registerTool(
    "submit_question",
    {
      description:
        "Ask the owner a question. Reuse the retry reference only for identical input.",
      inputSchema: ask,
      outputSchema: question,
    },
    (input) => result(submit(db, digest, input)),
  );
  server.registerTool(
    "get_request",
    {
      description:
        "Retrieve your original question and the owner's recorded answer.",
      inputSchema: lookup,
      outputSchema: question,
    },
    (input) => result(retrieve(db, digest, input.reference)),
  );
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    return await transport.handleRequest(c.req.raw);
  } finally {
    await server.close();
  }
}
