import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { readNameStyle, saveNameStyle } from "./name-style"

const stored = new Map<string, string>()

beforeEach(() => {
  stored.clear()
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe("name style", () => {
  it("is remembered, and forgotten again for the usual style", () => {
    saveNameStyle("last-first")
    expect(readNameStyle()).toBe("last-first")
    saveNameStyle(undefined)
    expect(readNameStyle()).toBeUndefined()
    expect(stored.size).toBe(0)
  })

  it("ignores a stored value it does not know", () => {
    stored.set("people-list-names", "upside-down")
    expect(readNameStyle()).toBeUndefined()
  })

  it("does without storage that cannot be used", () => {
    vi.stubGlobal("localStorage", undefined)
    expect(() => saveNameStyle("full")).not.toThrow()
    expect(readNameStyle()).toBeUndefined()
  })
})
