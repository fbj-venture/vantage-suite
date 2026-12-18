import { Button, Hr, Link, Text, render } from "react-email"

import { EmailLayout } from "../components/layout"
import type { EmailMessage } from "../send"

type VerifyEmailProps = {
  name?: string | null
  /** The single-use link that confirms the address. */
  url: string
}

/**
 * Sent when someone whose email is not yet verified tries to sign in, and after an admin changes
 * someone's email address. Preview it with `pnpm email:dev`.
 */
export default function VerifyEmail({ name, url }: VerifyEmailProps) {
  return (
    <EmailLayout preview="Confirm your email address for Venture Vantage">
      <Text className="my-4 text-base leading-6 text-gray-800">{name ? `Hi ${name},` : "Hi,"}</Text>
      <Text className="my-4 text-base leading-6 text-gray-800">
        Please confirm your email address. You can sign in once you have.
      </Text>
      <Button
        href={url}
        className="my-4 box-border block rounded bg-brand px-6 py-3 text-center text-base font-bold text-white no-underline"
      >
        Confirm my email
      </Button>
      <Text className="my-4 text-sm leading-5 text-gray-600">
        If the button does not work, copy this address into your browser:
      </Text>
      <Text className="my-2 break-all text-sm leading-5 text-gray-600">
        <Link href={url} className="text-brand">
          {url}
        </Link>
      </Text>
      <Hr className="my-6 border-solid border-gray-200" />
      <Text className="my-2 text-sm leading-5 text-gray-500">
        If you did not expect this, you can ignore this email.
      </Text>
    </EmailLayout>
  )
}

VerifyEmail.PreviewProps = {
  name: "Alex",
  url: "http://localhost:3000/api/auth/verify-email?token=PREVIEW-ONLY",
} satisfies VerifyEmailProps

export async function verifyEmailMessage({
  to,
  ...props
}: VerifyEmailProps & { to: string }): Promise<EmailMessage> {
  const element = <VerifyEmail {...props} />
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })])
  return { to, subject: "Confirm your email for Venture Vantage", html, text }
}
