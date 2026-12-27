import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vite-plus/test"

import { MarkdownText } from "./markdown-text"

const html = (source: string) => renderToStaticMarkup(<MarkdownText source={source} />)

describe("MarkdownText", () => {
  it("shows markdown as markup, with links opening safely elsewhere", () => {
    const out = html("**Bring** a [friend](https://example.org)")
    expect(out).toContain("<strong>Bring</strong>")
    expect(out).toContain('href="https://example.org"')
    expect(out).toContain('rel="noopener noreferrer"')
  })

  // Anything already stored is made harmless, whatever the save check let through.
  it("never emits script, handlers, unsafe links or remote pictures", () => {
    const out = html(
      "<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1))\n\n![pic](https://t.example/p.png)",
    )
    expect(out).not.toMatch(/<script|<img|<iframe|href="javascript/i)
    expect(out).toContain("&lt;script&gt;")
    expect(out).toContain("pic")
  })

  it("keeps single line breaks, as typed", () => {
    expect(html("one\ntwo")).toContain("whitespace-pre-line")
  })
})
