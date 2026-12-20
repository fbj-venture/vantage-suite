import { describe, expect, it } from "vite-plus/test"

import { mergeVisibleOrder, orderByKeys } from "./order"

const items = [{ k: "a" }, { k: "b" }, { k: "c" }]
const keys = (list: { k: string }[]) => list.map((item) => item.k)

describe("orderByKeys", () => {
  it("keeps the original order when nothing is saved", () => {
    expect(keys(orderByKeys(items, [], (item) => item.k))).toEqual(["a", "b", "c"])
  })

  it("follows the saved order", () => {
    expect(keys(orderByKeys(items, ["c", "a", "b"], (item) => item.k))).toEqual(["c", "a", "b"])
  })

  it("puts items missing from the saved order last, in their original order", () => {
    expect(keys(orderByKeys(items, ["c"], (item) => item.k))).toEqual(["c", "a", "b"])
  })

  it("ignores saved keys that have no item", () => {
    expect(keys(orderByKeys(items, ["x", "b"], (item) => item.k))).toEqual(["b", "a", "c"])
  })

  it("does not change the array it is given", () => {
    orderByKeys(items, ["c"], (item) => item.k)
    expect(keys(items)).toEqual(["a", "b", "c"])
  })
})

describe("mergeVisibleOrder", () => {
  it("is just the new order when nothing is hidden", () => {
    expect(mergeVisibleOrder(["a", "b", "c"], ["c", "a", "b"])).toEqual(["c", "a", "b"])
  })

  it("keeps a hidden card where it was while the visible ones swap", () => {
    expect(mergeVisibleOrder(["a", "h", "b"], ["b", "a"])).toEqual(["b", "h", "a"])
  })

  it("leaves everything alone when the visible order did not change", () => {
    expect(mergeVisibleOrder(["a", "h", "b"], ["a", "b"])).toEqual(["a", "h", "b"])
  })

  it("handles no visible cards", () => {
    expect(mergeVisibleOrder(["h", "i"], [])).toEqual(["h", "i"])
  })
})
