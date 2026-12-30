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
            <Heading as="h1" className="m-0 mb-6">
              {/* The whole wordmark is an image: dark mode lightens coloured text, not images. */}
              <Img src={`cid:${ICON_CID}`} alt="Vantage" width="150" height="42" />
            </Heading>
            {children}
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}
