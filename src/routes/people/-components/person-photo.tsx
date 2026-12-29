import { useMutation, useQueryClient } from "@tanstack/react-query"
import { ImageUpIcon, Trash2Icon, UserIcon } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { Spinner } from "#/components/spinner"
import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog"
import { preparePersonPhoto } from "#/lib/prepare-person-photo"
import type { PersonDetails } from "./person-details.fn"
import { deletePersonPhoto, uploadPersonPhoto } from "./photo.fn"

type Chosen = { photo: File; thumbnail: File; preview: string }

/** The person's photo, with Upload, Replace and Remove for those who may. */
export function PersonPhoto({ person, name }: { person: PersonDetails; name: string }) {
  const input = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const [chosen, setChosen] = useState<Chosen>()

  const close = () => {
    if (chosen) URL.revokeObjectURL(chosen.preview)
    setChosen(undefined)
  }
  // Thumbnails show in several lists, so all of People is read again.
  const reload = () => queryClient.invalidateQueries({ queryKey: ["people"] })

  const save = useMutation({
    mutationFn: async ({ photo, thumbnail }: Chosen) => {
      const form = new FormData()
      form.set("personId", person.id)
      form.set("photo", photo)
      form.set("thumbnail", thumbnail)
      const result = await uploadPersonPhoto({ data: form })
      if (!result.ok) throw new Error(result.error)
    },
    onSuccess: async () => {
      await reload()
      toast.success("Photo saved")
      close()
    },
    onError: (error) => toast.error(error.message),
  })
  const remove = useMutation({
    mutationFn: () => deletePersonPhoto({ data: { personId: person.id } }),
    onSuccess: async () => {
      await reload()
      toast.success("Photo removed")
    },
    onError: () => toast.error("The photo could not be removed."),
  })

  async function choose(file: File | undefined) {
    if (!file) return
    const made = await preparePersonPhoto(file)
    if (!made.ok) return void toast.error(made.error)
    setChosen({ ...made, preview: URL.createObjectURL(made.photo) })
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {person.photoUrl ? (
        <img
          src={person.photoUrl}
          alt={`Photo of ${name}`}
          className="size-32 rounded-full object-cover"
        />
      ) : (
        <span className="flex size-32 items-center justify-center rounded-full border bg-muted/40">
          <UserIcon className="size-12 text-primary" />
        </span>
      )}
      {person.canEditPhoto && (
        <div className="flex gap-2">
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => {
              void choose(event.target.files?.[0])
              // So choosing the same file again is noticed.
              event.target.value = ""
            }}
          />
          <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
            <ImageUpIcon />
            {person.photoUrl ? "Replace" : "Upload"}
            <span className="sr-only">photo</span>
          </Button>
          {person.photoUrl && (
            <Button
              variant="outline"
              size="sm"
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
            >
              {remove.isPending ? <Spinner /> : <Trash2Icon />}
              Remove<span className="sr-only">photo</span>
            </Button>
          )}
        </div>
      )}

      <Dialog
        open={chosen !== undefined}
        onOpenChange={(open) => !open && !save.isPending && close()}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Use this photo?</DialogTitle>
            <DialogDescription>It is cropped to a square about its middle.</DialogDescription>
          </DialogHeader>
          {chosen && (
            <img src={chosen.preview} alt="Preview" className="mx-auto size-64 rounded-full" />
          )}
          <DialogFooter>
            <Button variant="outline" disabled={save.isPending} onClick={close}>
              Cancel
            </Button>
            <Button disabled={save.isPending} onClick={() => chosen && save.mutate(chosen)}>
              {save.isPending && <Spinner />}
              Save photo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
