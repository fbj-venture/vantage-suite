import { describe, expect, it } from "vite-plus/test"

import { readSongbook } from "./songbook"

// VideoPsalm's format: bare field names, and real line breaks inside strings.
const book = (...songs: string[]) =>
  `\uFEFF{Songs:[${songs.join(",")}],IsCompressed:0,\nText:"Songs"}`
const verses = `Verses:[{\nText:"One\ntwo"}]`

describe("readSongbook", () => {
  it("reads titles and authors despite bare keys and line breaks in strings", () => {
    const text = book(
      `{Author:"Matt Redman",${verses},\nText:"Blessed Be Your Name"}`,
      `{${verses},\nText:"Desert Song"}`,
    )
    expect(readSongbook(text).songs).toEqual([
      { title: "Blessed Be Your Name", author: "Matt Redman" },
      { title: "Desert Song", author: null },
    ])
  })

  it("leaves text that looks like a field name, and escaped quotes, alone", () => {
    const text = book(`{${verses},Text:"He said \\"Note: {a:1}\\""}`)
    expect(readSongbook(text).songs[0]?.title).toBe('He said "Note: {a:1}"')
  })

  it("tidies spacing and drops the Title: prefix", () => {
    const text = book(`{Author:"Kathryn  Scott ",${verses},Text:"Title: New Wine\n "}`)
    expect(readSongbook(text).songs).toEqual([{ title: "New Wine", author: "Kathryn Scott" }])
  })

  it("corrects the authors it is told to", () => {
    const text = book(`{Author:"MattRedman",${verses},Text:"Always"}`)
    expect(readSongbook(text, { MattRedman: "Matt Redman" }).songs[0]?.author).toBe("Matt Redman")
  })

  it("skips entries without lyrics, and says which", () => {
    const text = book(`{Verses:[],Text:"Title: Sermon"}`, `{Text:"Slides"}`)
    expect(readSongbook(text)).toEqual({ songs: [], skipped: ["Sermon", "Slides"] })
  })

  it("keeps one of two songs with the same title and author, whatever their case", () => {
    const text = book(`{${verses},Text:"Always"}`, `{${verses},Text:"ALWAYS"}`)
    expect(readSongbook(text)).toEqual({
      songs: [{ title: "Always", author: null }],
      skipped: ["ALWAYS"],
    })
  })

  it("refuses a file that is not a songbook", () => {
    expect(() => readSongbook("{Other:1}")).toThrow("no list of songs")
    expect(() => readSongbook("{Songs:[")).toThrow()
  })
})
