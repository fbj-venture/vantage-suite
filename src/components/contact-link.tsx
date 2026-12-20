import { MapPinIcon, PhoneIcon } from "lucide-react"

import { WhatsAppIcon } from "#/components/icons/whatsapp-icon"
import { formatPhoneNumber } from "#/lib/phone-format"
import { mailtoHref, mapsHref, telHref, whatsappHref } from "#/lib/person-format"

/** An email address that opens the default mail app with a new message to it. */
export function EmailLink({ address }: { address: string }) {
  return <a href={mailtoHref(address)}>{address}</a>
}

/**
 * A phone number, shown formatted, that asks the device to call it (opens the phone or calling
 * app), with a phone icon before it (part of the same link) and a WhatsApp icon beside it that opens a chat with the number. The icon is left out
 * when the number has no country code, because WhatsApp cannot place it.
 */
export function PhoneLink({ number }: { number: string }) {
  const whatsapp = whatsappHref(number)
  return (
    <span className="inline-flex items-center gap-6">
      <a href={telHref(number)} className="inline-flex items-center gap-2">
        <PhoneIcon className="size-4 shrink-0" />
        {formatPhoneNumber(number)}
      </a>
      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Message ${formatPhoneNumber(number)} on WhatsApp`}
          title="Message on WhatsApp"
        >
          <WhatsAppIcon className="size-4" />
        </a>
      )}
    </span>
  )
}

/** True on iPhone, iPad and Mac, which have Apple Maps. Only call in the browser. */
const isApplePlatform = () =>
  typeof navigator !== "undefined" && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)

/** "Open in maps": opens a maps app on the device with the address in its search box. */
export function MapLink({ lines }: { lines: readonly string[] }) {
  return (
    <a
      href={mapsHref(lines, isApplePlatform())}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-1 inline-flex items-center gap-1 text-xs"
    >
      <MapPinIcon className="size-3.5" />
      Open in maps
    </a>
  )
}
