/**
 * How an order of service will look once changes still being saved are in. Like the roster changes,
 * each must be safe to apply to data that already has it.
 */
export type Behaviour = "text" | "song"

export type SongChoice = {
  songId: string
  title: string
  author: string | null
  url: string | null
}

/** `unsaved`: not in the database yet, so nothing can be done to it. */
export type ItemSong = SongChoice & { id: string; saving?: boolean; unsaved?: boolean }

export type OrderItem = {
  id: string
  kindName: string
  behaviour: Behaviour
  text: string | null
  notes: string | null
  songs: ItemSong[]
  saving?: boolean
  unsaved?: boolean
}

export type OrderChange =
  // The id is chosen before saving, so the saved item is known when it arrives.
  | { type: "addItem"; id: string; kindName: string; behaviour: Behaviour }
  | { type: "updateItem"; itemId: string; text: string | null; notes: string | null }
  | { type: "removeItem"; itemId: string }
  | { type: "reorderItems"; ids: string[] }
  | { type: "addSong"; itemId: string; tempId: string; song: SongChoice }
  | { type: "removeSong"; id: string }
  | { type: "reorderSongs"; itemId: string; ids: string[] }

/** In the order of `ids`; any it does not name keep their places at the end. */
function ordered<T extends { id: string }>(list: T[], ids: string[]) {
  const place = (entry: T) => {
    const at = ids.indexOf(entry.id)
    return at === -1 ? ids.length : at
  }
  return [...list].sort((a, b) => place(a) - place(b))
}

const sameSong = (a: SongChoice, b: SongChoice) =>
  a.songId === b.songId ||
  (a.title.toLowerCase() === b.title.toLowerCase() &&
    (a.author ?? "").toLowerCase() === (b.author ?? "").toLowerCase())

function applyChange(items: OrderItem[], change: OrderChange): OrderItem[] {
  const one = (id: string, to: (item: OrderItem) => OrderItem) =>
    items.map((item) => (item.id === id ? to(item) : item))

  switch (change.type) {
    case "addItem": {
      const { id, kindName, behaviour } = change
      if (items.some((item) => item.id === id)) return items
      const blank = { text: null, notes: null, songs: [], saving: true, unsaved: true }
      return [...items, { id, kindName, behaviour, ...blank }]
    }
    case "updateItem":
      return one(change.itemId, (item) => ({
        ...item,
        text: change.text,
        notes: change.notes,
        saving: true,
      }))
    case "removeItem":
      return items.filter((item) => item.id !== change.itemId)
    case "reorderItems":
      return ordered(items, change.ids)
    case "addSong":
      return one(change.itemId, (item) =>
        item.songs.some((song) => sameSong(song, change.song))
          ? item
          : {
              ...item,
              songs: [
                ...item.songs,
                { ...change.song, id: change.tempId, saving: true, unsaved: true },
              ],
            },
      )
    case "removeSong":
      return items.map((item) => ({
        ...item,
        songs: item.songs.filter((song) => song.id !== change.id),
      }))
    case "reorderSongs":
      return one(change.itemId, (item) => ({ ...item, songs: ordered(item.songs, change.ids) }))
  }
}

export const applyOrderChanges = (items: OrderItem[], changes: OrderChange[]) =>
  changes.reduce(applyChange, items)
