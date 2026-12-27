import { useQuery } from "@tanstack/react-query"
import { PlusIcon } from "lucide-react"
import { useRef, useState, type FormEvent } from "react"

import { Button } from "#/components/ui/button"
import { Input } from "#/components/ui/input"
import type { SongChoice } from "#/lib/order-changes"
import { formText, isWebUrl, SONG_AUTHOR_MAX, SONG_TITLE_MAX, URL_MAX } from "#/lib/order-rules"
import { useDebounced } from "#/lib/use-debounced"
import { useListKeyboard } from "#/lib/use-list-keyboard"
import { songSearchOptions } from "./order.queries"

export type NewSong = { title: string; author: string | null; url: string | null }

/**
 * Looks songs up in the library as they are typed, and adds one that is not there on the spot.
 * `held` are the ids already on the item.
 */
export function SongAdder({
  held,
  onPick,
  onNew,
  disabled,
}: {
  held: string[]
  onPick: (song: SongChoice) => void
  onNew: (song: NewSong) => void
  disabled?: boolean
}) {
  const [text, setText] = useState("")
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string>()
  const inputRef = useRef<HTMLInputElement>(null)
  const keyboard = useListKeyboard(inputRef)

  const typed = text.trim()
  const term = useDebounced(text, 200).trim()
  const { data } = useQuery({ ...songSearchOptions(term), enabled: term !== "" })
  // Only once they are for what is in the box, so a stale list is never offered.
  const found = typed !== "" && term === typed ? data : undefined
  const offered = (found ?? []).filter((song) => !held.includes(song.id))
  const known = found?.some((song) => song.title.toLowerCase() === typed.toLowerCase())

  function done() {
    setText("")
    setAdding(false)
    setError(undefined)
    inputRef.current?.focus()
  }

  function pick({ id, ...song }: (typeof offered)[number]) {
    onPick({ songId: id, ...song })
    done()
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (key: string) => formText(form, key) || null
    const url = value("url")
    if (url && !isWebUrl(url)) {
      return setError("A link must start with http:// or https://.")
    }
    onNew({ title: typed, author: value("author"), url })
    done()
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-1">
      <Input
        ref={inputRef}
        value={text}
        maxLength={SONG_TITLE_MAX}
        disabled={disabled}
        onChange={(event) => {
          setText(event.target.value)
          setAdding(false)
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setText("")
          else if (event.key === "Enter" && offered[0]) pick(offered[0])
          // Nothing like it: Enter starts adding it.
          else if (event.key === "Enter" && found && !known) setAdding(true)
          else keyboard.onInputKeyDown(event)
        }}
        placeholder="Add a song"
        aria-label="Add a song"
        autoComplete="off"
      />
      {typed !== "" && found && !adding && (
        <ul className="flex max-h-64 flex-col divide-y overflow-y-auto rounded-md border text-sm">
          {offered.map((song, index) => (
            <li key={song.id}>
              <button
                type="button"
                {...keyboard.itemProps(index)}
                onClick={() => pick(song)}
                className="flex w-full justify-between gap-3 px-3 py-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <span className="min-w-0 truncate">{song.title}</span>
                <span className="truncate text-muted-foreground">{song.author}</span>
              </button>
            </li>
          ))}
          {!known && (
            <li>
              <button
                type="button"
                {...keyboard.itemProps(offered.length)}
                onClick={() => setAdding(true)}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <PlusIcon className="size-4" />
                New song “{typed}”
              </button>
            </li>
          )}
          {known && offered.length === 0 && (
            <li className="px-3 py-1.5 text-muted-foreground">Already on this item.</li>
          )}
        </ul>
      )}
      {adding && (
        <form onSubmit={add} className="flex flex-col gap-2 rounded-md border p-2">
          <p className="text-sm font-medium">New song “{typed}”</p>
          <Input
            name="author"
            autoFocus
            maxLength={SONG_AUTHOR_MAX}
            placeholder="Author (optional)"
            aria-label="Author"
            autoComplete="off"
          />
          <Input
            name="url"
            maxLength={URL_MAX}
            placeholder="Link (optional)"
            aria-label="Link"
            autoComplete="off"
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" size="sm">
              Add song
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={done}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
