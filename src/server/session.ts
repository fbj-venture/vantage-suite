import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";

import { auth } from "#/lib/auth";

/** Returns the signed-in user, or null. Safe to call from route guards. */
export const getSessionUser = createServerFn({ method: "GET" }).handler(async () => {
  const session = await auth.api.getSession({ headers: getRequestHeaders() });
  if (!session) return null;
  const { id, name, email, role } = session.user;
  return { id, name, email, role: role ?? null };
});

/** Ends the current session and clears the session cookie. */
export const signOut = createServerFn({ method: "POST" }).handler(async () => {
  // The tanstackStartCookies plugin clears the cookie on the response.
  await auth.api.signOut({ headers: getRequestHeaders() });
  return { ok: true as const };
});
