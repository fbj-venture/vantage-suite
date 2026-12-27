import { and, asc, eq, ilike, inArray, or, sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { itemKind, orderItem, orderItemSong, service, song } from "#/db/schema"
import { markdownProblem } from "#/lib/markdown-rules"
import type { Behaviour } from "#/lib/order-changes"
import type { Result } from "./templates.query"
import type { Tx } from "./transaction"

/*
 * A service's order of service, the kinds of item and the song library. Each change takes the same
 * lock, so checks such as "is this name taken" still hold when it is made.
 */

type Db<T extends Record<string, unknown>> = NodePgDatabase<T> | Tx

const ok = (id?: string): Result => ({ ok: true, id })
const fail = (error: string): Result => ({ ok: false, error })
const GONE = "That no longer exists. Reload the page."

const lock = (tx: Tx) => tx.execute(sql`select pg_advisory_xact_lock(hashtext('serving.order'))`)

const created = (by: string) => ({ createdBy: by, updatedBy: by })

// ---------------------------------------------------------------------------
// A service's order.
// ---------------------------------------------------------------------------

/** A service's items in order, each with its songs, and its song list link; or null. */
export async function orderOfService<T extends Record<string, unknown>>(
  db: Db<T>,
  serviceId: string,
) {
  const [found] = await db
    .select({ songListUrl: service.songListUrl })
    .from(service)
    .where(eq(service.id, serviceId))
  if (!found) return null
  const items = await db
    .select({
      id: orderItem.id,
      kindName: itemKind.name,
      behaviour: itemKind.behaviour,
      text: orderItem.text,
      notes: orderItem.notes,
    })
    .from(orderItem)
    .innerJoin(itemKind, eq(itemKind.id, orderItem.kindId))
    .where(eq(orderItem.serviceId, serviceId))
    .orderBy(asc(orderItem.position), asc(orderItem.id))
  const songs = await db
    .select({
      id: orderItemSong.id,
      itemId: orderItemSong.itemId,
      songId: song.id,
      title: song.title,
      author: song.author,
      url: song.url,
    })
    .from(orderItemSong)
    .innerJoin(song, eq(song.id, orderItemSong.songId))
    .where(
      inArray(
        orderItemSong.itemId,
        items.map((item) => item.id),
      ),
    )
    .orderBy(asc(orderItemSong.position), asc(orderItemSong.id))
  return {
    ...found,
    items: items.map((item) => ({
      ...item,
      songs: songs
        .filter((row) => row.itemId === item.id)
        .map(({ itemId: _itemId, ...row }) => row),
    })),
  }
}

/** Adds an empty item of a kind at the end. The caller may choose its `id`. */
export async function addItem(
  tx: Tx,
  serviceId: string,
  kindId: string,
  by: string,
  id?: string,
): Promise<Result> {
  await lock(tx)
  const [on] = await tx.select({ id: service.id }).from(service).where(eq(service.id, serviceId))
  const [kind] = await tx.select({ id: itemKind.id }).from(itemKind).where(eq(itemKind.id, kindId))
  if (!on || !kind) return fail(GONE)
  const [{ next }] = await tx
    .select({ next: sql<number>`coalesce(max(${orderItem.position}), -1) + 1`.mapWith(Number) })
    .from(orderItem)
    .where(eq(orderItem.serviceId, serviceId))
  const [row] = await tx
    .insert(orderItem)
    .values({ id, serviceId, kindId, position: next, ...created(by) })
    .returning({ id: orderItem.id })
  return ok(row.id)
}

export async function updateItem(
  tx: Tx,
  itemId: string,
  input: { text: string | null; notes: string | null },
  by: string,
): Promise<Result> {
  // Checked here as well as on screen, since the server function is open to anyone signed in.
  const problem = input.text === null ? null : markdownProblem(input.text)
  if (problem) return fail(problem)
  await lock(tx)
  const rows = await tx
    .update(orderItem)
    .set({ ...input, updatedBy: by })
    .where(eq(orderItem.id, itemId))
    .returning({ id: orderItem.id })
  return rows.length ? ok(itemId) : fail(GONE)
}

export async function removeItem(tx: Tx, itemId: string): Promise<Result> {
  await lock(tx)
  await tx.delete(orderItem).where(eq(orderItem.id, itemId))
  return ok()
}

export async function reorderItems(
  tx: Tx,
  serviceId: string,
  ids: string[],
  by: string,
): Promise<Result> {
  await lock(tx)
  for (const [position, id] of ids.entries()) {
    await tx
      .update(orderItem)
      .set({ position, updatedBy: by })
      .where(and(eq(orderItem.id, id), eq(orderItem.serviceId, serviceId)))
  }
  return ok()
}

export async function setSongListUrl(
  tx: Tx,
  serviceId: string,
  url: string | null,
  by: string,
): Promise<Result> {
  await lock(tx)
  const rows = await tx
    .update(service)
    .set({ songListUrl: url, updatedBy: by })
    .where(eq(service.id, serviceId))
    .returning({ id: service.id })
  return rows.length ? ok() : fail(GONE)
}

// ---------------------------------------------------------------------------
// The songs on an item.
// ---------------------------------------------------------------------------

/** Puts a library song at the end of a song item. Already there, nothing changes. */
export async function addSong(tx: Tx, itemId: string, songId: string, by: string): Promise<Result> {
  await lock(tx)
  const [item] = await tx
    .select({ behaviour: itemKind.behaviour })
    .from(orderItem)
    .innerJoin(itemKind, eq(itemKind.id, orderItem.kindId))
    .where(eq(orderItem.id, itemId))
  if (!item) return fail(GONE)
  if (item.behaviour !== "song") return fail("That item does not hold songs.")
  const [found] = await tx.select({ id: song.id }).from(song).where(eq(song.id, songId))
  if (!found) return fail("That song no longer exists. Reload the page.")
  const [{ next }] = await tx
    .select({ next: sql<number>`coalesce(max(${orderItemSong.position}), -1) + 1`.mapWith(Number) })
    .from(orderItemSong)
    .where(eq(orderItemSong.itemId, itemId))
  await tx
    .insert(orderItemSong)
    .values({ itemId, songId, position: next, ...created(by) })
    .onConflictDoNothing()
  return ok()
}

export type SongInput = { title: string; author: string | null; url: string | null }

async function sameSong(tx: Tx, { title, author }: SongInput) {
  const [row] = await tx
    .select({ id: song.id })
    .from(song)
    .where(
      and(
        sql`lower(${song.title}) = lower(${title})`,
        sql`lower(coalesce(${song.author}, '')) = lower(${author ?? ""})`,
      ),
    )
  return row?.id
}

/** Adds a song typed on the item: a new one, or the library's if it has that title and author. */
export async function addNewSong(
  tx: Tx,
  itemId: string,
  input: SongInput,
  by: string,
): Promise<Result> {
  await lock(tx)
  let songId = await sameSong(tx, input)
  if (!songId) {
    const [row] = await tx
      .insert(song)
      .values({ ...input, ...created(by) })
      .returning({ id: song.id })
    songId = row.id
  }
  return addSong(tx, itemId, songId, by)
}

export async function removeSong(tx: Tx, itemSongId: string): Promise<Result> {
  await lock(tx)
  await tx.delete(orderItemSong).where(eq(orderItemSong.id, itemSongId))
  return ok()
}

export async function reorderSongs(
  tx: Tx,
  itemId: string,
  ids: string[],
  by: string,
): Promise<Result> {
  await lock(tx)
  for (const [position, id] of ids.entries()) {
    await tx
      .update(orderItemSong)
      .set({ position, updatedBy: by })
      .where(and(eq(orderItemSong.id, id), eq(orderItemSong.itemId, itemId)))
  }
  return ok()
}

// ---------------------------------------------------------------------------
// The song library.
// ---------------------------------------------------------------------------

const songColumns = { id: song.id, title: song.title, author: song.author, url: song.url }

/** Every song, and whether it is on any order of service. */
export const listSongs = <T extends Record<string, unknown>>(db: Db<T>) =>
  db
    .select({
      ...songColumns,
      used: sql<boolean>`exists (select 1 from ${orderItemSong} where ${orderItemSong.songId} = "song"."id")`,
    })
    .from(song)
    .orderBy(asc(song.title), asc(song.author))

/** Up to ten songs whose title or author contains the text. */
export function searchSongs<T extends Record<string, unknown>>(db: Db<T>, text: string) {
  const like = `%${text.trim().replace(/[\\%_]/g, "\\$&")}%`
  return db
    .select(songColumns)
    .from(song)
    .where(or(ilike(song.title, like), ilike(song.author, like)))
    .orderBy(asc(song.title), asc(song.author))
    .limit(10)
}

/** Adds a song, or with an `id` changes that one. */
export async function saveSong(
  tx: Tx,
  { id, ...input }: SongInput & { id?: string },
  by: string,
): Promise<Result> {
  await lock(tx)
  const same = await sameSong(tx, input)
  if (same && same !== id) return fail("That song is already in the library.")
  if (!id) {
    const [row] = await tx
      .insert(song)
      .values({ ...input, ...created(by) })
      .returning({ id: song.id })
    return ok(row.id)
  }
  const rows = await tx
    .update(song)
    .set({ ...input, updatedBy: by })
    .where(eq(song.id, id))
    .returning({ id: song.id })
  return rows.length ? ok(id) : fail(GONE)
}

export async function deleteSong(tx: Tx, songId: string): Promise<Result> {
  await lock(tx)
  const [used] = await tx
    .select({ id: orderItemSong.id })
    .from(orderItemSong)
    .where(eq(orderItemSong.songId, songId))
    .limit(1)
  if (used) return fail("That song is on an order of service, so it is kept.")
  await tx.delete(song).where(eq(song.id, songId))
  return ok()
}

// ---------------------------------------------------------------------------
// Kinds of item.
// ---------------------------------------------------------------------------

/** The kinds in their order, and whether any item is of each. */
export const listKinds = <T extends Record<string, unknown>>(db: Db<T>) =>
  db
    .select({
      id: itemKind.id,
      name: itemKind.name,
      behaviour: itemKind.behaviour,
      used: sql<boolean>`exists (select 1 from ${orderItem} where ${orderItem.kindId} = "item_kind"."id")`,
    })
    .from(itemKind)
    .orderBy(asc(itemKind.position), asc(itemKind.id))

async function kindNameTaken(tx: Tx, name: string, except?: string) {
  const rows = await tx
    .select({ id: itemKind.id })
    .from(itemKind)
    .where(sql`lower(${itemKind.name}) = lower(${name})`)
  return rows.some((row) => row.id !== except)
}

const NAME_TAKEN = "There is already a kind with that name."

export async function addKind(
  tx: Tx,
  name: string,
  behaviour: Behaviour,
  by: string,
): Promise<Result> {
  await lock(tx)
  if (await kindNameTaken(tx, name)) return fail(NAME_TAKEN)
  const [{ next }] = await tx
    .select({ next: sql<number>`coalesce(max(${itemKind.position}), -1) + 1`.mapWith(Number) })
    .from(itemKind)
  const [row] = await tx
    .insert(itemKind)
    .values({ name, behaviour, position: next, ...created(by) })
    .returning({ id: itemKind.id })
  return ok(row.id)
}

/** Only the name can change: items already made are filled in to suit the behaviour. */
export async function renameKind(
  tx: Tx,
  kindId: string,
  name: string,
  by: string,
): Promise<Result> {
  await lock(tx)
  if (await kindNameTaken(tx, name, kindId)) return fail(NAME_TAKEN)
  const rows = await tx
    .update(itemKind)
    .set({ name, updatedBy: by })
    .where(eq(itemKind.id, kindId))
    .returning({ id: itemKind.id })
  return rows.length ? ok(kindId) : fail(GONE)
}

export async function deleteKind(tx: Tx, kindId: string): Promise<Result> {
  await lock(tx)
  const [used] = await tx
    .select({ id: orderItem.id })
    .from(orderItem)
    .where(eq(orderItem.kindId, kindId))
    .limit(1)
  if (used) return fail("That kind is on an order of service, so it is kept.")
  await tx.delete(itemKind).where(eq(itemKind.id, kindId))
  return ok()
}

export async function reorderKinds(tx: Tx, ids: string[], by: string): Promise<Result> {
  await lock(tx)
  for (const [position, id] of ids.entries()) {
    await tx.update(itemKind).set({ position, updatedBy: by }).where(eq(itemKind.id, id))
  }
  return ok()
}
