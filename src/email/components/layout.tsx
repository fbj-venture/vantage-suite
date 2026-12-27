import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Tailwind,
  pixelBasedPreset,
} from "react-email"

import { ICON_CID } from "../brand"

/**
 * The shared frame for every email: brand heading, white card, grey surround. Email rules apply:
 * Tailwind with pixelBasedPreset, no flexbox or grid, no media queries.
 */
export function EmailLayout({
  preview,
  children,
}: {
  /** The grey snippet shown next to the subject in an inbox. */
  preview: string
  children: React.ReactNode
}) {
  return (
    <Html lang="en">
      <Tailwind
        config={{
          presets: [pixelBasedPreset],
          theme: { extend: { colors: { brand: "#1e40af" } } },
        }}
      >
        <Head />
        <Body className="bg-gray-100 font-sans">
          <Preview>{preview}</Preview>
          <Container className="mx-auto my-10 max-w-xl rounded bg-white p-8">
            <Heading as="h1" className="m-0 mb-6 text-2xl font-bold text-brand">
              {/* The icon is the V of Vantage. */}
              <Img
                src={`cid:${ICON_CID}`}
                alt="V"
                width="22"
                height="20"
                style={{ display: "inline", verticalAlign: "baseline" }}
              />
              antage
            </Heading>
            {children}
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}
