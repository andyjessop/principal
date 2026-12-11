import { createRoute, type OpenAPIHono } from "@hono/zod-openapi";
import {
  getSessionRoute,
  type Session,
  session as sessionSchema,
  signInRoute,
  signOutRoute,
  signUpRoute,
} from "@principal/contracts/session";
import { APIError } from "better-auth/api";
import { drizzle } from "drizzle-orm/d1";
import type { Context } from "hono";
import type { AppEnv } from "../../env.ts";
import { declaredProblem } from "../../problem.ts";
import { csrfTokenFor } from "./csrf.ts";
import { authFor, requireSession } from "./middleware.ts";
import { user } from "./schema.ts";

/** Copies the cookies Better Auth set (or cleared) onto our response. */
function forwardCookies(c: Context<AppEnv>, from: Headers): void {
  for (const cookie of from.getSetCookie()) {
    c.header("set-cookie", cookie, { append: true });
  }
}

async function publicSession(
  c: Context<AppEnv>,
  user: { id: string; name: string },
  token: string,
): Promise<Session> {
  return sessionSchema.parse({
    user: { id: user.id, name: user.name },
    csrfToken: await csrfTokenFor(c.env.CSRF_SECRET, token),
  });
}

/**
 * Registers `/api/session`. Better Auth owns accounts, password hashing and
 * session rows; these routes are the only door to it, so its own endpoints
 * (which return tokens in their bodies) are not exposed.
 */
export function registerSession(app: OpenAPIHono<AppEnv>): void {
  app.openapi(
    createRoute({
      ...getSessionRoute,
      middleware: [requireSession({ csrf: false })],
    }),
    (c) => {
      const actor = c.get("actor");
      return c.json(
        sessionSchema.parse({
          user: { id: actor.userId, name: actor.name },
          csrfToken: c.get("csrfToken"),
        }),
        200,
      );
    },
  );

  app.openapi(createRoute(signInRoute), async (c) => {
    try {
      const { headers, response } = await authFor(c).api.signInEmail({
        body: c.req.valid("json"),
        headers: c.req.raw.headers,
        returnHeaders: true,
      });
      forwardCookies(c, headers);
      return c.json(await publicSession(c, response.user, response.token), 200);
    } catch (error) {
      if (error instanceof APIError && error.statusCode === 401) {
        return declaredProblem(
          c,
          401,
          "invalid_credentials",
          "That email and password don't match.",
        );
      }
      throw error;
    }
  });

  app.openapi(createRoute(signUpRoute), async (c) => {
    const { setupSecret, ...owner } = c.req.valid("json");
    if (!c.env.SETUP_SECRET || setupSecret !== c.env.SETUP_SECRET) {
      return declaredProblem(
        c,
        403,
        "forbidden",
        "The setup secret is incorrect.",
      );
    }
    const claimed = async (): Promise<boolean> =>
      (await drizzle(c.env.DB).select({ id: user.id }).from(user).limit(1))
        .length > 0;
    const closed = (): never =>
      declaredProblem(
        c,
        409,
        "installation_claimed",
        "This installation already has an owner. Sign in to continue.",
      );
    if (await claimed()) {
      return closed();
    }
    try {
      const { headers, response } = await authFor(c).api.signUpEmail({
        body: owner,
        headers: c.req.raw.headers,
        returnHeaders: true,
      });
      if (!response.token) {
        throw new Error("Sign-up did not start a session.");
      }
      forwardCookies(c, headers);
      return c.json(await publicSession(c, response.user, response.token), 201);
    } catch (error) {
      if (await claimed()) {
        return closed();
      }
      throw error;
    }
  });

  app.openapi(
    createRoute({
      ...signOutRoute,
      middleware: [requireSession({ csrf: true })],
    }),
    async (c) => {
      const { headers } = await authFor(c).api.signOut({
        headers: c.req.raw.headers,
        returnHeaders: true,
      });
      forwardCookies(c, headers);
      return c.body(null, 204);
    },
  );
}
