import { Resend } from "resend"
import { ENV } from "varlock/env"

import { inlineImages } from "./brand"

export type EmailMessage = {
  to: string
  subject: string
  html: string
  /** Plain-text version, for mail clients that don't show HTML and for spam filters. */
  text: string
}

export type SendEmailResult = { ok: true; id: string | null } | { ok: false; error: string }

/**
 * Sends one email through Resend, from EMAIL_FROM.
 *
 * With no RESEND_API_KEY set (local development) nothing is sent: the message is printed to the
 * server console so links can still be copied. In production a missing key is an error, so a
 * reset email can never silently go nowhere.
 */
export async function sendEmail(message: EmailMessage): Promise<SendEmailResult> {
  const apiKey = ENV.RESEND_API_KEY
  const from = ENV.EMAIL_FROM

  if (!apiKey || !from) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, error: "Email is not configured: set RESEND_API_KEY and EMAIL_FROM" }
    }
    console.log(
      `\n[email] Not sent (RESEND_API_KEY or EMAIL_FROM is empty). To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n`,
    )
    return { ok: true, id: null }
  }

  const resend = new Resend(apiKey)
  const { data, error } = await resend.emails.send({
    from,
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
    attachments: inlineImages(message.html),
  })
  if (error) return { ok: false, error: error.message }
  return { ok: true, id: data?.id ?? null }
}
