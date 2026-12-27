import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { song } from "#/db/schema"
import type { ImportSong } from "#/lib/songbook"
import type { Tx } from "./transaction"

/**
 * Adds the songs the library does not already have (same title and author, ignoring case) and
 * returns those added. Songs already there are left as they are. The dates default to now.
 */
export async function importSongs<T extends Record<string, unknown>>(
  db: NodePgDatabase<T> | Tx,
  songs: ImportSong[],
  by: string,
): Promise<ImportSong[]> {
  if (!songs.length) return []
  return db
    .insert(song)
    .values(songs.map((s) => ({ ...s, createdBy: by, updatedBy: by })))
    .onConflictDoNothing()
    .returning({ title: song.title, author: song.author })
}
