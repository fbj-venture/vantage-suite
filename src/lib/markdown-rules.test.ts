import { describe, expect, it } from "vite-plus/test"

import { markdownProblem } from "./markdown-rules"

describe("markdownProblem", () => {
  it("accepts ordinary markdown, and < used as text or shown as code", () => {
    for (const good of [
      "# Title\n\n- one\n- **two**",
      "[site](https://example.org) and [mail](mailto:a@b.org)",
      "a < b and <3",
      "<https://example.org>",
      "`<script>` in code\n\n```\n<b>\n```",
    ]) {
      expect(markdownProblem(good), good).toBeNull()
    }
  })

  it("refuses HTML wherever it hides", () => {
    for (const bad of [
      "<script>alert(1)</script>",
      "hi <img src=x onerror=alert(1)>",
      "- <iframe src=//x>",
      "> <style>*{}</style>",
      "| a |\n|---|\n| <svg onload=x> |",
      "**bold <b onclick=x>here</b>**",
      "<!-- hidden -->",
      "<javascript:alert(1)>",
    ]) {
      expect(markdownProblem(bad), bad).toMatch(/HTML/)
    }
  })

  it("refuses links that could run script", () => {
    for (const bad of [
      "[x](javascript:alert(1))",
      "[x](data:text/html,hi)",
      "[r]\n\n[r]: vbscript:x",
    ]) {
      expect(markdownProblem(bad), bad).toMatch(/link/i)
    }
  })

  it("refuses pictures", () => {
    expect(markdownProblem("![p](https://example.org/p.png)")).toMatch(/[Pp]icture/)
  })
})
