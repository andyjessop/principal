import { z } from "zod";

export const ask = z.strictObject({
  retryReference: z.string().trim().min(1).max(128),
  title: z.string().trim().min(1).max(160),
  question: z.string().trim().min(1).max(12000),
});
export const lookup = z.strictObject({ reference: z.uuid() });
export const reply = z.strictObject({
  answer: z.string().trim().min(1).max(12000),
});
export const question = z.object({
  reference: z.uuid(),
  title: z.string(),
  question: z.string(),
  source: z.string(),
  status: z.enum(["pending", "responded"]),
  answer: z.string().nullable(),
  createdAt: z.number(),
});
export const connection = z.object({
  id: z.uuid(),
  label: z.string(),
  revoked: z.boolean(),
});
export const newConnection = z.strictObject({
  commandId: z.uuid(),
  label: z.string().trim().min(1).max(100),
});
export const credential = z.object({ token: z.string(), endpoint: z.url() });
export const inbox = z.object({
  requests: z.array(question),
  connections: z.array(connection),
});
