import { useState, type FormEvent, type ReactNode } from "react"

import { Spinner } from "#/components/spinner"
import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog"
import { Input } from "#/components/ui/input"
import { Label } from "#/components/ui/label"
import { formText, isWebUrl, SONG_AUTHOR_MAX, SONG_TITLE_MAX, URL_MAX } from "#/lib/order-rules"
import { saveSong } from "./order.fn"
import { useServingChange } from "./use-serving-change"

/** Adds a song to the library, or changes `song`. */
export function SongDialog({
  song,
  trigger,
}: {
  song?: { id: string; title: string; author: string | null; url: string | null }
  trigger: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string>()
  const { run, busy } = useServingChange()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (key: string) => formText(form, key)
    const url = value("url")
    if (url && !isWebUrl(url)) return setError("A link must start with http:// or https://.")
    setError(undefined)
    try {
      await run(
        () =>
          saveSong({
            data: { id: song?.id, title: value("title"), author: value("author"), url },
          }),
        { success: "Song saved" },
      )
      setOpen(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The song could not be saved.")
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setError(undefined)
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{song ? "Edit song" : "New song"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="song-title">Title</Label>
            <Input
              id="song-title"
              name="title"
              defaultValue={song?.title}
              maxLength={SONG_TITLE_MAX}
              required
              pattern=".*\S.*"
              autoComplete="off"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="song-author">Author (optional)</Label>
            <Input
              id="song-author"
              name="author"
              defaultValue={song?.author ?? ""}
              maxLength={SONG_AUTHOR_MAX}
              autoComplete="off"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="song-url">Link (optional)</Label>
            <Input
              id="song-url"
              name="url"
              defaultValue={song?.url ?? ""}
              maxLength={URL_MAX}
              placeholder="https://…"
              autoComplete="off"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner />}
              {busy ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
