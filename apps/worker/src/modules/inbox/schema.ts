import { integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

export const connections = sqliteTable("connection", {
  id: text().primaryKey(),
  label: text().notNull(),
  digest: text().notNull().unique(),
  revoked: integer({ mode: "boolean" }).notNull().default(false),
});
export const requests = sqliteTable(
  "request",
  {
    reference: text().primaryKey(),
    connectionId: text()
      .notNull()
      .references(() => connections.id),
    retryReference: text().notNull(),
    title: text().notNull(),
    question: text().notNull(),
    createdAt: integer().notNull(),
    answer: text(),
    firstRetrievedAt: integer(),
  },
  (t) => [unique().on(t.connectionId, t.retryReference)],
);
