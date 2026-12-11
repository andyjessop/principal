import { keelBaseQuery } from "@keel/core/http";
import { createApi } from "@reduxjs/toolkit/query/react";

// Modules add their endpoints with api.injectEndpoints.
export const api = createApi({
  reducerPath: "api",
  // The CSRF token is read structurally from the session module's slice, so
  // this file imports no module.
  baseQuery: keelBaseQuery<{ session: { csrfToken: string | null } }>({
    csrf: (state) => state.session.csrfToken,
  }),
  tagTypes: ["Inbox"],
  endpoints: () => ({}),
});
