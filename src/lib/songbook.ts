/*
 * Reads a VideoPsalm songbook. It is nearly JSON, but field names are not quoted and strings hold
 * real line breaks, so both are put right before parsing. Only titles and authors are taken.
 */

export type ImportSong = { title: string; author: string | null }
export type Songbook = { songs: ImportSong[]; skipped: string[] }

type Entry = { Text?: string; Author?: string; Verses?: { Text?: string }[] }

// A whole string, or a bare field name. Matching strings first keeps their contents from being
// read as field names.
const TOKEN = /"(?:[^"\\]|\\[\s\S])*"|[A-Za-z_]\w*(?=\s*:)/g

const toJson = (text: string) =>
  text
    .replace(/^\uFEFF/, "")
    .replace(TOKEN, (token) =>
      token.startsWith('"')
        ? token.replace(/\p{Cc}/gu, (c) => JSON.stringify(c).slice(1, -1))
        : `"${token}"`,
    )

const tidy = (value: string | undefined) => (value ?? "").replace(/\s+/g, " ").trim()

/**
 * The songs in the book, and the titles left out: entries with no lyrics (slides and placeholders)
 * and repeats of a title and author. `authors` maps a misspelt name to the right one.
 */
export function readSongbook(text: string, authors: Record<string, string> = {}): Songbook {
  const entries = (JSON.parse(toJson(text)) as { Songs?: Entry[] }).Songs
  if (!Array.isArray(entries)) throw new Error("The file has no list of songs")

  const songs: ImportSong[] = []
  const skipped: string[] = []
  const seen = new Set<string>()
  for (const entry of entries) {
    const title = tidy(entry.Text).replace(/^Title:\s*/i, "")
    const name = tidy(entry.Author)
    const author = (authors[name] ?? name) || null
    const key = JSON.stringify([title.toLowerCase(), author?.toLowerCase()])
    if (!title || !entry.Verses?.some((verse) => tidy(verse.Text)) || seen.has(key)) {
      skipped.push(title || "(no title)")
      continue
    }
    seen.add(key)
    songs.push({ title, author })
  }
  return { songs, skipped }
}
