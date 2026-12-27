import { useQuery, useQueryClient } from "@tanstack/react-query"
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { useState, type FormEvent, type ReactNode } from "react"

import { SavingMark, Spinner } from "#/components/spinner"
import { Badge } from "#/components/ui/badge"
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
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group"
import { formText, KIND_NAME_MAX } from "#/lib/order-rules"
import { addItemKind, deleteItemKind, renameItemKind, reorderItemKinds } from "./order.fn"
import { itemKindsOptions } from "./order.queries"
import { SortableStack } from "./sortable-stack"
import { DeleteDialog } from "./template-dialogs"
import { useServingChange } from "./use-serving-change"

const HOLDS = { text: "Text", song: "Songs" } as const

type Kind = { id: string; name: string; behaviour: keyof typeof HOLDS; used: boolean }

/** The kinds of item, in the order they are offered when adding to a service. */
export function KindsList() {
  const { data: kinds, isError } = useQuery(itemKindsOptions)
  const queryClient = useQueryClient()
  const { run } = useServingChange()
  const reordering = useServingChange()

  if (isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        The kinds could not be loaded.
      </p>
    )
  }
  if (!kinds) return <p className="text-sm text-muted-foreground">Loading…</p>

  function reorder(moved: Kind[]) {
    queryClient.setQueryData(itemKindsOptions.queryKey, moved)
    reordering.apply(() => reorderItemKinds({ data: { ids: moved.map((kind) => kind.id) } }), {
      failure: "The kinds could not be reordered",
    })
  }

  return (
    <div className="flex flex-col gap-3">
      {kinds.length === 0 && <p className="text-sm text-muted-foreground">No kinds yet.</p>}
      <div className="flex flex-col gap-2">
        <SortableStack
          id="item-kinds"
          items={kinds}
          nameOf={(kind) => kind.name}
          onReorder={reorder}
        >
          {(kind, handle) => (
            <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-3 shadow-xs max-sm:py-1.5">
              <span className="min-w-0 flex-1 font-medium break-words">{kind.name}</span>
              <Badge variant="secondary">{HOLDS[kind.behaviour]}</Badge>
              <KindDialog
                title="Rename kind"
                name={kind.name}
                onSave={({ name }) =>
                  run(() => renameItemKind({ data: { kindId: kind.id, name } }), {
                    success: "Kind saved",
                  })
                }
                trigger={
                  <Button variant="ghost" size="icon" aria-label={`Rename ${kind.name}`}>
                    <PencilIcon />
                  </Button>
                }
              />
              <DeleteDialog
                title={`Delete ${kind.name}?`}
                onDelete={() =>
                  run(() => deleteItemKind({ data: { kindId: kind.id } }), {
                    success: "Kind deleted",
                  })
                }
                trigger={
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={kind.used}
                    title={kind.used ? "In use on an order of service" : undefined}
                    aria-label={`Delete ${kind.name}${kind.used ? " (in use)" : ""}`}
                  >
                    <Trash2Icon />
                  </Button>
                }
              >
                It can no longer be added to a service.
              </DeleteDialog>
              {reordering.busy ? <SavingMark /> : handle}
            </div>
          )}
        </SortableStack>
      </div>
      <KindDialog
        title="New kind"
        chooses
        onSave={({ name, behaviour }) =>
          run(() => addItemKind({ data: { name, behaviour } }), { success: "Kind saved" })
        }
        trigger={
          <Button className="self-start">
            <PlusIcon />
            Kind
          </Button>
        }
      />
    </div>
  )
}

function KindDialog({
  trigger,
  title,
  name = "",
  chooses = false,
  onSave,
}: {
  trigger: ReactNode
  title: string
  name?: string
  /** Whether what it holds is chosen: only when it is made. */
  chooses?: boolean
  onSave: (values: { name: string; behaviour: keyof typeof HOLDS }) => Promise<unknown>
}) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaving(true)
    setError(undefined)
    try {
      await onSave({
        name: formText(form, "name"),
        behaviour: form.get("behaviour") === "song" ? "song" : "text",
      })
      setOpen(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That could not be saved.")
    } finally {
      setSaving(false)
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
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="kind-name">Name</Label>
            <Input
              id="kind-name"
              name="name"
              defaultValue={name}
              maxLength={KIND_NAME_MAX}
              required
              pattern=".*\S.*"
              autoComplete="off"
            />
          </div>
          {chooses && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Each item holds</legend>
              <RadioGroup name="behaviour" defaultValue="text">
                <Label className="flex items-center gap-2 font-normal">
                  <RadioGroupItem value="text" />
                  Text
                </Label>
                <Label className="flex items-center gap-2 font-normal">
                  <RadioGroupItem value="song" />
                  Songs from the library
                </Label>
              </RadioGroup>
              <p className="text-sm text-muted-foreground">This cannot be changed later.</p>
            </fieldset>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving && <Spinner />}
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
