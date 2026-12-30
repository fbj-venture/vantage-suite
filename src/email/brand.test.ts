import { describe, expect, it } from "vite-plus/test"

import { ICON_CID, inlineImages } from "./brand"
import { servingNoticeEmail } from "./templates/serving-notice"

describe("the brand in emails", () => {
  it("is shown from an image sent with the email", async () => {
    const message = await servingNoticeEmail({
      to: "a@x.test",
      serviceTitle: "Sunday",
      when: "Sun 5 Jan, 09:00",
      lines: [],
    })
    expect(message.html).toContain(`src="cid:${ICON_CID}"`)
    expect(message.html).toContain('alt="Vantage"')
    expect(message.text).not.toContain("cid:")
    expect(inlineImages(message.html)).toMatchObject([{ contentId: ICON_CID }])
    expect(inlineImages("<p>plain</p>")).toEqual([])
  })
})
