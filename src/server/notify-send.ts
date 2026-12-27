import { sendEmail } from "#/email/send"
import { servingNoticeEmail } from "#/email/templates/serving-notice"
import { auth } from "#/lib/auth"
import { formatServiceDate } from "#/lib/service-schedule"
import { newToken, noticeUrl } from "./notify-link"
import type { Outgoing, SendDeps } from "./notify.query"

export async function deliverNotice({ email, service, token }: Outgoing) {
  // Spaced out, to stay within the email provider's rate limit.
  await new Promise((done) => setTimeout(done, 500))
  return sendEmail(
    await servingNoticeEmail({
      to: email.to,
      name: email.recipientName,
      serviceTitle: service.title,
      when: formatServiceDate(service.startsAt),
      lines: email.lines,
      url: token ? noticeUrl(token) : null,
    }),
  )
}

/**
 * An account with no password and an unverified address: nobody can sign in to it until the link
 * in the email is used to choose one. Called without request headers, which Better Auth allows
 * from the server, because a scheduler is not an admin.
 */
async function createAccount(name: string, email: string) {
  const created = await auth.api.createUser({
    body: { name, email, data: { emailVerified: false } },
  })
  return created.user.id
}

export const sendDeps: SendDeps = { createAccount, deliver: deliverNotice, newToken }
