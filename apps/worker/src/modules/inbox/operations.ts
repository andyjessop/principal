import { type ask, question } from "@principal/contracts/inbox";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { z } from "zod";
import { connections, requests } from "./schema.ts";

export async function tokenDigest(raw: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(raw),
  );
  return Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function issueToken(secret: string, id: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`principal/connection/v1/${id}`),
  );
  return (
    "pc_" +
    Array.from(new Uint8Array(mac), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("")
  );
}
export class Refusal extends Error {}
export const projection: {
  reference: typeof requests.reference;
  title: typeof requests.title;
  question: typeof requests.question;
  answer: typeof requests.answer;
  source: typeof connections.label;
  createdAt: typeof requests.createdAt;
  status: ReturnType<typeof sql<string>>;
} = {
  reference: requests.reference,
  title: requests.title,
  question: requests.question,
  answer: requests.answer,
  source: connections.label,
  createdAt: requests.createdAt,
  status: sql<string>`case when ${requests.answer} is null then 'pending' else 'responded' end`,
};
export async function submit(
  db: DrizzleD1Database,
  digest: string,
  input: z.infer<typeof ask>,
): Promise<z.infer<typeof question>> {
  const { title, question: body, retryReference } = input;
  // Select the live connection inside the write so a revocation can't race a cached permission.
  await db.run(sql`insert into request (reference,connectionId,retryReference,title,question,createdAt)
 select ${crypto.randomUUID()},id,${retryReference},${title},${body},${Date.now()} from connection
 where digest=${digest} and revoked=0 on conflict(connectionId,retryReference) do nothing`);
  const [row] = await db
    .select(projection)
    .from(requests)
    .innerJoin(connections, eq(connections.id, requests.connectionId))
    .where(
      and(
        eq(connections.digest, digest),
        eq(connections.revoked, false),
        eq(requests.retryReference, retryReference),
      ),
    );
  if (!row) {
    throw new Refusal("Access denied.");
  }
  if (row.title !== title || row.question !== body) {
    throw new Refusal("That retry reference belongs to a different question.");
  }
  return question.parse(row);
}
export async function retrieve(
  db: DrizzleD1Database,
  digest: string,
  reference: string,
): Promise<z.infer<typeof question>> {
  const permitted = and(
    eq(connections.digest, digest),
    eq(connections.revoked, false),
  );
  const [_, rows] = await db.batch([
    db
      .update(requests)
      .set({ firstRetrievedAt: Date.now() })
      .where(
        and(
          eq(requests.reference, reference),
          isNull(requests.firstRetrievedAt),
          sql`answer is not null and connectionId in (select id from connection where digest=${digest} and revoked=0)`,
        ),
      ),
    db
      .select(projection)
      .from(requests)
      .innerJoin(connections, eq(connections.id, requests.connectionId))
      .where(and(permitted, eq(requests.reference, reference))),
  ]);
  if (!rows[0]) {
    throw new Refusal("Request unavailable.");
  }
  return question.parse(rows[0]);
}
