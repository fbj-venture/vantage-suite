import { Button, Hr, Text, render } from "react-email"

import { EmailLayout } from "../components/layout"
import { teamAndRole } from "#/lib/template-rules"
import type { EmailMessage } from "../send"

type ServingNoticeProps = {
  name?: string | null
  serviceTitle: string
  /** The date and time, already written out. */
  when: string
  /** One per role: who, where, and whether it is new or moved. */
  lines: { name: string; team: string; role: string; why: "new" | "moved" | null }[]
  /** The one-off link to reply, when the recipient has an account. */
  url?: string | null
  linkDays?: number
}

const NOTE = { new: " – new", moved: " – new time" }

export default function ServingNoticeEmail({
  name,
  serviceTitle,
  when,
  lines,
  url,
  linkDays = 7,
}: ServingNoticeProps) {
  return (
    <EmailLayout preview={`You are serving on ${when}`}>
      <Text className="my-4 text-base leading-6 text-gray-800">{name ? `Hi ${name},` : "Hi,"}</Text>
      <Text className="my-4 text-base leading-6 text-gray-800">
        Here is who is down to serve at <strong>{serviceTitle}</strong> on <strong>{when}</strong>.
      </Text>
      {lines.map((line) => (
        <Text
          key={`${line.name} ${line.team} ${line.role}`}
          className="my-1 text-base leading-6 text-gray-800"
        >
          • {teamAndRole(line.team, line.role)} ({line.name}){line.why ? NOTE[line.why] : ""}
        </Text>
      ))}
      {url ? (
        <>
          <Button
            href={url}
            className="my-4 box-border block rounded bg-brand px-6 py-3 text-center text-base font-bold text-white no-underline"
          >
            Accept or decline
          </Button>
          <Text className="my-4 text-sm leading-5 text-gray-600">
            The link works once and expires in {linkDays} days.
          </Text>
        </>
      ) : (
        <Text className="my-4 text-base leading-6 text-gray-800">
          If you cannot make it, please tell your scheduler.
        </Text>
      )}
      <Hr className="my-6 border-solid border-gray-200" />
      <Text className="my-2 text-sm leading-5 text-gray-500">Venture Church</Text>
    </EmailLayout>
  )
}

ServingNoticeEmail.PreviewProps = {
  name: "Alex",
  serviceTitle: "Sunday Morning",
  when: "Sun 5 Jan, 09:00",
  lines: [{ name: "Alex", team: "Band", role: "Drums", why: "new" }],
  url: "http://localhost:3000/notice?token=PREVIEW-ONLY",
} satisfies ServingNoticeProps

/** Renders the email (HTML and plain text) ready for sendEmail. */
export async function servingNoticeEmail({
  to,
  ...props
}: ServingNoticeProps & { to: string }): Promise<EmailMessage> {
  const element = <ServingNoticeEmail {...props} />
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })])
  return { to, subject: `Serving: ${props.serviceTitle}, ${props.when}`, html, text }
}
