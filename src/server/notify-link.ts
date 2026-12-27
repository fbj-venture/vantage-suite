import { createHash, randomBytes } from "node:crypto"
import { ENV } from "varlock/env"

export const LINK_DAYS = 7

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex")

/** A new one-off link token; only its hash is stored. */
export function newToken() {
  const token = randomBytes(32).toString("base64url")
  return {
    token,
    hash: hashToken(token),
    expiresAt: new Date(Date.now() + LINK_DAYS * 24 * 60 * 60 * 1000),
  }
}

export const noticeUrl = (token: string) =>
  new URL(`/notice?token=${token}`, ENV.BETTER_AUTH_URL).toString()
