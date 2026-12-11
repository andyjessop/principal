import {
  credential,
  inbox,
  type newConnection,
  question,
} from "@principal/contracts/inbox";
import type { z } from "zod";
import { api } from "../../api.ts";

export const inboxApi = api.injectEndpoints({
  endpoints: (build) => ({
    inbox: build.query<z.infer<typeof inbox>, void>({
      query: () => ({ path: "/api/inbox", schema: inbox }),
      providesTags: ["Inbox"],
    }),
    connectAgent: build.mutation<
      z.infer<typeof credential>,
      z.infer<typeof newConnection>
    >({
      query: (body) => ({
        path: "/api/connections",
        method: "POST",
        body,
        schema: credential,
      }),
      invalidatesTags: ["Inbox"],
    }),
    revokeAgent: build.mutation<undefined, string>({
      query: (id) => ({
        path: `/api/connections/${id}`,
        method: "DELETE",
        empty: true,
      }),
      invalidatesTags: ["Inbox"],
    }),
    answer: build.mutation<
      z.infer<typeof question>,
      { reference: string; answer: string }
    >({
      query: ({ reference, answer }) => ({
        path: `/api/requests/${reference}/answer`,
        method: "POST",
        body: { answer },
        schema: question,
      }),
      invalidatesTags: ["Inbox"],
    }),
  }),
});
