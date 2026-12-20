import { describe, expect, it } from "vite-plus/test"

import { orderByKeys } from "./order"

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
