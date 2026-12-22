import { describe, expect, it } from "vite-plus/test"

import {
  escapeLike,
  normaliseSearch,
  searchTerms,
  SEARCH_MAX_LENGTH,
  SEARCH_MAX_TERMS,
} from "./search-text"

describe("normaliseSearch", () => {
  it("trims and collapses whitespace", () => {
    expect(normaliseSearch("  ann \t  smith \n")).toBe("ann smith")
  })

  it("cuts to the maximum length", () => {
    expect(normaliseSearch("a".repeat(SEARCH_MAX_LENGTH + 50))).toHaveLength(SEARCH_MAX_LENGTH)
  })

  it("gives an empty string for blank text", () => {
    expect(normaliseSearch("   ")).toBe("")
  })
})

describe("searchTerms", () => {
  it("splits into words", () => {
    expect(searchTerms("ann  smith")).toEqual(["ann", "smith"])
  })

  it("gives no words for blank text", () => {
    expect(searchTerms("  ")).toEqual([])
  })

  it("uses only the first few words", () => {
    expect(searchTerms("a b c d e f g")).toHaveLength(SEARCH_MAX_TERMS)
  })
})

describe("escapeLike", () => {
  it("escapes the LIKE wildcards and the escape character", () => {
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\")
  })

  it("leaves ordinary text alone", () => {
    expect(escapeLike("O'Brien")).toBe("O'Brien")
  })
})
