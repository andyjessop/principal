import {
  createRouter,
  q,
  type RouteName,
  type RouterState,
  route,
  type TypedRouter,
} from "@keel/router";

import { copy } from "./copy.ts";

export const routes = {
  home: route("/", { title: copy.app.title.home }),
  signIn: route("/sign-in", {
    title: copy.app.title.signIn,
    query: { returnTo: q.optional(q.string) },
  }),
  signUp: route("/sign-up", { title: copy.app.title.signUp }),
  notFound: route("/404", { title: copy.app.title.notFound }),
} as const;

export type AppRoutes = typeof routes;
export type AppRouteName = RouteName<AppRoutes>;
export type AppRouterState = RouterState<AppRoutes>;
export type AppRouter = TypedRouter<AppRoutes>;

export const router: AppRouter = createRouter({ routes, fallback: "notFound" });
export const createTestRouter = (): AppRouter =>
  createRouter({ routes, fallback: "notFound", browser: null });

export const selectRouteName = (state: {
  router: AppRouterState;
}): AppRouteName | null => state.router.current?.name ?? null;
