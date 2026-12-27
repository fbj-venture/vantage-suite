import { createServerFn } from "@tanstack/react-start"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { notification, notificationItem, userPerson } from "#/db/schema"
import { auth } from "#/lib/auth"
import { emailAgain, findLink, isLive, useLink } from "./notify-link.query"
import { hashToken, newToken } from "./notify-link"
import { deliverNotice } from "./notify-send"
import { blockedFor, recordFailure } from "./rate-limit"

// Public: the person opening the link is not signed in. The token is the only proof.
const Input = v.object({ token: v.pipe(v.string(), v.minLength(1), v.maxLength(100)) })

/**
 * Whether the link still works. Only someone signed in as the person it was sent to uses it up
 * here, so mail scanners, which are signed in as nobody, cannot spend it.
 */
export const checkNotice = createServerFn({ method: "GET" })
  .validator(Input)
  .handler(async ({ data }) => {
    const hash = hashToken(data.token)
    const link = await findLink(db, hash)
    if (!link) return { state: "unknown" as const, signedInAs: null }
    const session = await auth.api.getSession({ headers: getRequestHeaders() })
    if (session) {
      const [mine] = await db
        .select({ personId: userPerson.personId })
        .from(userPerson)
        .where(eq(userPerson.userId, session.user.id))
      if (mine?.personId === link.personId) {
        await useLink(db, hash, new Date())
        return { state: "mine" as const, signedInAs: null }
      }
    }
    return {
      state: isLive(link, new Date()) ? ("ready" as const) : ("stale" as const),
      signedInAs: session?.user.name ?? null,
    }
  })

/** Uses the link: on to choosing a password for a new account, otherwise signing in. */
export const continueNotice = createServerFn({ method: "POST" })
  .validator(Input)
  .handler(async ({ data }) => {
    const found = await useLink(db, hashToken(data.token), new Date())
    if (!found) return { to: "stale" as const }
    if (found.hasPassword) return { to: "sign-in" as const }
    // The token Better Auth's own "choose a password" page expects.
    const token = newToken().token
    const context = await auth.$context
    await context.internalAdapter.createVerificationValue({
      identifier: `reset-password:${token}`,
      value: found.userId,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    })
    return { to: "password" as const, token }
  })

/** Emails a fresh link to the same address, for a link that is spent or expired. */
export const resendNotice = createServerFn({ method: "POST" })
  .validator(Input)
  .handler(async ({ data }) => {
    const hash = hashToken(data.token)
    const key = `notice:${hash}`
    const failed = { ok: false as const, error: "The email could not be sent. Try again later." }
    if (blockedFor(key, 2)) return failed
    recordFailure(key, 60 * 60 * 1000)

    const found = await emailAgain(db, hash)
    if (!found || isLive(found.link, new Date())) return failed
    const fresh = newToken()
    const { serviceId, personId, address } = found.link
    const by = "Link request"
    const [record] = await db
      .insert(notification)
      .values({
        serviceId,
        personId,
        address,
        tokenHash: fresh.hash,
        expiresAt: fresh.expiresAt,
        createdBy: by,
        updatedBy: by,
      })
      .returning({ id: notification.id })
    await db.insert(notificationItem).values(
      found.lines.map(({ name: _name, why: _why, ...line }) => ({
        ...line,
        notificationId: record.id,
      })),
    )
    const result = await deliverNotice({
      email: {
        recipientId: personId,
        recipientName: found.recipientName,
        to: address,
        account: "has",
        lines: found.lines,
      },
      service: found.service,
      token: fresh.token,
    })
    await db
      .update(notification)
      .set(result.ok ? { sentAt: new Date() } : { error: result.error })
      .where(eq(notification.id, record.id))
    return result.ok ? { ok: true as const } : failed
  })
