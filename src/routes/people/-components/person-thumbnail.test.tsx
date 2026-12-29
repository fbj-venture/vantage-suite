import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vite-plus/test"

import { PersonThumbnail } from "./person-thumbnail"

describe("PersonThumbnail", () => {
  it("shows the thumbnail", () => {
    const out = renderToStaticMarkup(<PersonThumbnail thumbnail="data:image/webp;base64,AA==" />)
    expect(out).toContain('src="data:image/webp;base64,AA=="')
    expect(out).toContain('alt=""')
  })

  it("shows the person icon without one", () => {
    const out = renderToStaticMarkup(<PersonThumbnail thumbnail={null} />)
    expect(out).toContain("<svg")
    expect(out).not.toContain("<img")
  })
})
