import { Button, Hr, Link, Text, render } from "react-email"

import { EmailLayout } from "../components/layout"
import type { EmailMessage } from "../send"

type PasswordResetEmailProps = {
  /** First name or full name; the greeting falls back to a plain "Hi," without it. */
  name?: string | null
  /** The single-use link that opens the choose-a-password page. */
  url: string
  /** How long the link lasts, for the wording only; the real expiry is set in lib/auth.ts. */
  expiryHours?: number
}

/**
 * The "choose a password" email. It serves "I forgot my password" and also a new account that
 * has no password yet, so the wording covers both.
 *
 * Preview it with `pnpm email:dev` (http://localhost:3010).
 */
export default function PasswordResetEmail({
  name,
  url,
  expiryHours = 1,
}: PasswordResetEmailProps) {
  return (
    <EmailLayout preview="Choose your Venture Vantage password">
      <Text className="my-4 text-base leading-6 text-gray-800">{name ? `Hi ${name},` : "Hi,"}</Text>
      <Text className="my-4 text-base leading-6 text-gray-800">
        Use the button below to choose a password for your account.
      </Text>
      <Button
        href={url}
        className="my-4 box-border block rounded bg-brand px-6 py-3 text-center text-base font-bold text-white no-underline"
      >
        Choose a password
      </Button>
      <Text className="my-4 text-sm leading-5 text-gray-600">
        The link works once and expires in {expiryHours} hour{expiryHours === 1 ? "" : "s"}. If the
        button does not work, copy this address into your browser:
      </Text>
      <Text className="my-2 break-all text-sm leading-5 text-gray-600">
        <Link href={url} className="text-brand">
          {url}
        </Link>
      </Text>
      <Hr className="my-6 border-solid border-gray-200" />
      <Text className="my-2 text-sm leading-5 text-gray-500">
        If you did not ask for this, you can ignore this email and nothing will change.
      </Text>
    </EmailLayout>
  )
}

PasswordResetEmail.PreviewProps = {
  name: "Alex",
  url: "http://localhost:3000/reset-password?token=PREVIEW-ONLY",
} satisfies PasswordResetEmailProps

/** Renders the email (HTML and plain text) ready for sendEmail. */
export async function passwordResetEmail({
  to,
  ...props
}: PasswordResetEmailProps & { to: string }): Promise<EmailMessage> {
  const element = <PasswordResetEmail {...props} />
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })])
  return { to, subject: "Choose your Venture Vantage password", html, text }
}
