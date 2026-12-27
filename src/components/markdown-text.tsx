import { Markdown, type MarkdownComponents } from "@tanstack/markdown/react"
import type { ComponentProps } from "react"

const Heading = (props: ComponentProps<"h3">) => <h3 {...props} className="font-semibold" />

const components: MarkdownComponents = {
  // Sized to sit under the item's own heading.
  h1: Heading,
  h2: Heading,
  h3: Heading,
  h4: Heading,
  h5: Heading,
  h6: Heading,
  a: (props) => (
    <a
      {...props}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium underline underline-offset-2"
    />
  ),
  // Only its description: a picture from elsewhere would tell that site who is reading.
  img: ({ alt }) => <span>{alt}</span>,
  p: (props) => <p {...props} className="whitespace-pre-line" />,
  ul: (props) => <ul {...props} className="ml-5 list-disc" />,
  ol: (props) => <ol {...props} className="ml-5 list-decimal" />,
  li: (props) => <li {...props} className="whitespace-pre-line" />,
  blockquote: (props) => (
    <blockquote {...props} className="border-l-2 pl-3 text-muted-foreground" />
  ),
  pre: (props) => <pre {...props} className="overflow-x-auto rounded-md bg-muted p-2 text-xs" />,
  table: (props) => (
    <table
      {...props}
      className="border-collapse [&_td]:border [&_td]:px-2 [&_th]:border [&_th]:px-2"
    />
  ),
}

/**
 * Markdown shown as markup, and nothing more. HTML in it is not switched on, so it reads as text,
 * and links that could run script are dropped.
 */
export function MarkdownText({ source }: { source: string }) {
  return (
    <div className="flex flex-col gap-2 text-sm break-words">
      <Markdown components={components}>{source}</Markdown>
    </div>
  )
}
