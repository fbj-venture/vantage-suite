import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import { db } from "#/db"
import {
  isWebUrl,
  ITEM_NOTES_MAX,
  ITEM_TEXT_MAX,
  KIND_NAME_MAX,
  SONG_AUTHOR_MAX,
  SONG_TITLE_MAX,
  URL_MAX,
} from "#/lib/order-rules"
import { unlessPast } from "#/server/past-service"
import { requireEditor } from "#/server/require-editor"
import { requireScheduler } from "#/server/require-scheduler"
import { requireServingViewer } from "#/server/require-serving-viewer"
import * as order from "#/server/order.query"

const Id = v.pipe(v.string(), v.uuid())
const Ids = v.pipe(v.array(Id), v.maxLength(500))
const tidy = (text: string) => text.trim().replace(/\s+/g, " ")
const named = (max: number) =>
  v.pipe(v.string(), v.transform(tidy), v.minLength(1), v.maxLength(max))
/** Optional text; empty is stored as null. */
const optional = (max: number) =>
  v.pipe(
    v.string(),
    v.trim(),
    v.maxLength(max),
    v.transform((text) => text || null),
  )
const Url = v.pipe(
  v.string(),
  v.trim(),
  v.maxLength(URL_MAX),
  v.check((text) => text === "" || isWebUrl(text), "Not a web address"),
  v.transform((text) => text || null),
)
const Song = {
  title: named(SONG_TITLE_MAX),
  author: optional(SONG_AUTHOR_MAX),
  url: Url,
}
const Behaviour = v.picklist(["text", "song"])

export const getOrderOfService = createServerFn({ method: "GET" })
  .middleware([requireServingViewer])
  .validator(v.object({ serviceId: Id }))
  .handler(({ data }) => order.orderOfService(db, data.serviceId))

export const listItemKinds = createServerFn({ method: "GET" })
  .middleware([requireEditor])
  .handler(() => order.listKinds(db))

export const listSongs = createServerFn({ method: "GET" })
  .middleware([requireEditor])
  .handler(() => order.listSongs(db))

export const searchSongs = createServerFn({ method: "GET" })
  .middleware([requireEditor])
  .validator(v.object({ text: v.pipe(v.string(), v.maxLength(SONG_TITLE_MAX)) }))
  .handler(({ data }) => (data.text.trim() ? order.searchSongs(db, data.text) : []))

export const addOrderItem = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ serviceId: Id, kindId: Id, id: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { service: data.serviceId }, context.maySchedule, () =>
        order.addItem(tx, data.serviceId, data.kindId, context.name, data.id),
      ),
    ),
  )

export const updateOrderItem = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(
    v.object({ itemId: Id, text: optional(ITEM_TEXT_MAX), notes: optional(ITEM_NOTES_MAX) }),
  )
  .handler(({ data: { itemId, ...input }, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { item: itemId }, context.maySchedule, () =>
        order.updateItem(tx, itemId, input, context.name),
      ),
    ),
  )

export const removeOrderItem = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ itemId: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { item: data.itemId }, context.maySchedule, () =>
        order.removeItem(tx, data.itemId),
      ),
    ),
  )

export const reorderOrderItems = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ serviceId: Id, ids: Ids }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { service: data.serviceId }, context.maySchedule, () =>
        order.reorderItems(tx, data.serviceId, data.ids, context.name),
      ),
    ),
  )

export const setSongListUrl = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ serviceId: Id, url: Url }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { service: data.serviceId }, context.maySchedule, () =>
        order.setSongListUrl(tx, data.serviceId, data.url, context.name),
      ),
    ),
  )

export const addItemSong = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ itemId: Id, songId: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { item: data.itemId }, context.maySchedule, () =>
        order.addSong(tx, data.itemId, data.songId, context.name),
      ),
    ),
  )

export const addNewItemSong = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ itemId: Id, ...Song }))
  .handler(({ data: { itemId, ...input }, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { item: itemId }, context.maySchedule, () =>
        order.addNewSong(tx, itemId, input, context.name),
      ),
    ),
  )

export const removeItemSong = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ id: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { itemSong: data.id }, context.maySchedule, () =>
        order.removeSong(tx, data.id),
      ),
    ),
  )

export const reorderItemSongs = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ itemId: Id, ids: Ids }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { item: data.itemId }, context.maySchedule, () =>
        order.reorderSongs(tx, data.itemId, data.ids, context.name),
      ),
    ),
  )

export const saveSong = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ id: v.optional(Id), ...Song }))
  .handler(({ data, context }) => db.transaction((tx) => order.saveSong(tx, data, context.name)))

export const deleteSong = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ songId: Id }))
  .handler(({ data }) => db.transaction((tx) => order.deleteSong(tx, data.songId)))

export const addItemKind = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(v.object({ name: named(KIND_NAME_MAX), behaviour: Behaviour }))
  .handler(({ data, context }) =>
    db.transaction((tx) => order.addKind(tx, data.name, data.behaviour, context.name)),
  )

export const renameItemKind = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(v.object({ kindId: Id, name: named(KIND_NAME_MAX) }))
  .handler(({ data, context }) =>
    db.transaction((tx) => order.renameKind(tx, data.kindId, data.name, context.name)),
  )

export const deleteItemKind = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(v.object({ kindId: Id }))
  .handler(({ data }) => db.transaction((tx) => order.deleteKind(tx, data.kindId)))

export const reorderItemKinds = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(v.object({ ids: Ids }))
  .handler(({ data, context }) =>
    db.transaction((tx) => order.reorderKinds(tx, data.ids, context.name)),
  )
