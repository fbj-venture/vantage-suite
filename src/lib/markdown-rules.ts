/**
 * What may be saved in a markdown text: markdown only. Any text is valid markdown, so the check is
 * for what could do more than lay out words: HTML, links that run script, and pictures.
 */
import { parseMarkdown } from "@tanstack/markdown/parser"

/** `<https://…>` is markdown's own way to write a link, not HTML. */
const ANGLE_LINK = /^<(https?|mailto):[^\s<>]*>$/i

/** Why the text cannot be saved, or null. */
export function markdownProblem(source: string): string | null {
  let unsafeLink = false
  // Parsed with HTML recognised, so that it can be found.
  const document = parseMarkdown(source, {
    allowHtml: true,
    urlTransform: (url, _kind, safe) => {
      if (url && !safe) unsafeLink = true
      return safe
    },
  })

  const types = new Set<string>()
  const visit = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(visit)
    if (typeof node !== "object" || node === null) return
    const { type, value } = node as { type?: unknown; value?: unknown }
    const isHtml = type === "html" || type === "inlineHtml"
    if (typeof type === "string" && !(isHtml && ANGLE_LINK.test(String(value)))) types.add(type)
    Object.values(node).forEach(visit)
  }
  visit(document.children)

  if (types.has("html") || types.has("inlineHtml")) {
    return "HTML is not allowed. Use Markdown, or put it between backticks to show it."
  }
  if (unsafeLink) return "A link may only go to a web page, an email address or a phone number."
  if (types.has("image")) return "Pictures cannot be added."
  return null
}
