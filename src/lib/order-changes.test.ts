import { describe, expect, it } from "vite-plus/test"

import { applyOrderChanges, type OrderChange, type OrderItem } from "./order-changes"

const song = (id: string, songId: string) => ({
  id,
  songId,
  title: songId,
  author: null,
  url: null,
})
const items: OrderItem[] = [
  { id: "n", kindName: "Notices", behaviour: "text", text: "Hi", notes: null, songs: [] },
  {
    id: "s",
    kindName: "Songs",
    behaviour: "song",
    text: null,
    notes: null,
    songs: [song("1", "a"), song("2", "b")],
  },
]
const apply = (...changes: OrderChange[]) => applyOrderChanges(items, changes)
const ids = (list: { id: string }[]) => list.map((entry) => entry.id)

describe("applyOrderChanges", () => {
  it("adds an item at the end, marked as saving", () => {
    const after = apply({ type: "addItem", id: "t", kindName: "Notices", behaviour: "text" })
    expect(ids(after)).toEqual(["n", "s", "t"])
    expect(after[2]).toMatchObject({ saving: true, unsaved: true })
  })

  it("does not add an item the saved data already has", () => {
    const add: OrderChange = { type: "addItem", id: "n", kindName: "Notices", behaviour: "text" }
    expect(ids(apply(add))).toEqual(["n", "s"])
  })

  it("knows a new song has arrived by its title and author", () => {
    const after = apply({
      type: "addSong",
      itemId: "s",
      tempId: "t",
      song: { songId: "t", title: "A", author: null, url: null },
    })
    expect(after[1].songs).toHaveLength(2)
  })

  it("removes, reorders and rewrites items", () => {
    expect(ids(apply({ type: "removeItem", itemId: "n" }))).toEqual(["s"])
    expect(ids(apply({ type: "reorderItems", ids: ["s", "n"] }))).toEqual(["s", "n"])
    expect(apply({ type: "updateItem", itemId: "n", text: "Bye", notes: "x" })[0]).toMatchObject({
      text: "Bye",
      notes: "x",
      saving: true,
    })
  })

  it("keeps an item the new order does not name, at the end", () => {
    expect(ids(apply({ type: "reorderItems", ids: ["s"] }))).toEqual(["s", "n"])
  })

  it("adds a song once, even to data that already has it", () => {
    const add = (songId: string): OrderChange => ({
      type: "addSong",
      itemId: "s",
      tempId: "t",
      song: { songId, title: songId, author: null, url: null },
    })
    expect(apply(add("a"))[1].songs).toHaveLength(2)
    expect(apply(add("c"), add("c"))[1].songs.map((s) => [s.songId, s.saving ?? false])).toEqual([
      ["a", false],
      ["b", false],
      ["c", true],
    ])
  })

  it("removes and reorders songs", () => {
    expect(ids(apply({ type: "removeSong", id: "1" })[1].songs)).toEqual(["2"])
    expect(ids(apply({ type: "reorderSongs", itemId: "s", ids: ["2", "1"] })[1].songs)).toEqual([
      "2",
      "1",
    ])
  })
})
