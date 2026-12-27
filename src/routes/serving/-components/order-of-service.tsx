import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ExternalLinkIcon, ListOrderedIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react"
import { useId, useState, type ReactNode } from "react"

import { MarkdownText } from "#/components/markdown-text"
import { SavingMark } from "#/components/spinner"
import { Button } from "#/components/ui/button"
import { Card, CardContent, CardHeader } from "#/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"
import { Input } from "#/components/ui/input"
import { Label } from "#/components/ui/label"
import { Textarea } from "#/components/ui/textarea"
import { markdownProblem } from "#/lib/markdown-rules"
import { applyOrderChanges, type OrderChange, type OrderItem } from "#/lib/order-changes"
import { isWebUrl, ITEM_NOTES_MAX, ITEM_TEXT_MAX, URL_MAX } from "#/lib/order-rules"
import { EmptyPage } from "./empty-page"
import {
  addItemSong,
  addNewItemSong,
  addOrderItem,
  removeItemSong,
  removeOrderItem,
  reorderItemSongs,
  reorderOrderItems,
  setSongListUrl,
  updateOrderItem,
} from "./order.fn"
import { itemKindsOptions, orderOptions } from "./order.queries"
import { SongAdder } from "./song-adder"
import { SortableStack } from "./sortable-stack"
import { DeleteDialog } from "./template-dialogs"
import { newId, tempId, usePendingOrder, useServingChange } from "./use-serving-change"

/** A service's order of service: read, or with `editing` changed. */
export function OrderOfService({ serviceId, editing }: { serviceId: string; editing: boolean }) {
  const { data, isError } = useQuery(orderOptions(serviceId))
  // As saved, with the changes still on their way laid over.
  const items = applyOrderChanges(data?.items ?? [], usePendingOrder(serviceId))

  if (isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        The order of service could not be loaded.
      </p>
    )
  }
  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>

  if (!editing) {
    return (
      <div className="flex flex-col gap-3">
        {data.songListUrl && <ExternalLink url={data.songListUrl}>Song list</ExternalLink>}
        {items.length === 0 ? (
          <EmptyPage icon={ListOrderedIcon} title="Nothing yet">
            The order of service will be listed here.
          </EmptyPage>
        ) : (
          <ol className="flex flex-col divide-y border-b">
            {items.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 py-4 break-words">
                <h2 className="font-display font-semibold">{item.kindName}</h2>
                {item.text && <MarkdownText source={item.text} />}
                {item.songs.length > 0 && (
                  <ol className="ml-5 flex list-decimal flex-col gap-2 text-sm">
                    {item.songs.map((song) => (
                      <li key={song.id}>
                        <SongName song={song} />
                      </li>
                    ))}
                  </ol>
                )}
                {item.notes && (
                  <p className="text-sm whitespace-pre-line text-muted-foreground">{item.notes}</p>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    )
  }

  return <Editor serviceId={serviceId} songListUrl={data.songListUrl ?? ""} items={items} />
}

function ExternalLink({ url, children }: { url: string; children: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 self-start font-medium underline underline-offset-2"
    >
      {children}
      <ExternalLinkIcon className="size-3.5 shrink-0" />
    </a>
  )
}

function SongName({
  song,
}: {
  song: { title: string; author: string | null; url: string | null }
}) {
  return (
    <span className="flex flex-col items-start">
      {song.url ? (
        <ExternalLink url={song.url}>{song.title}</ExternalLink>
      ) : (
        <span>{song.title}</span>
      )}
      {song.author && <span className="text-muted-foreground">{song.author}</span>}
    </span>
  )
}

/** What is typed, kept until it is saved, so a refused change is not lost. */
function useDraft(saved: string, save: (value: string) => Promise<unknown> | undefined) {
  const [draft, setDraft] = useState<string>()
  return {
    value: draft ?? saved,
    onChange: (event: { target: { value: string } }) => setDraft(event.target.value),
    onBlur: () => {
      if (draft === undefined) return
      if (draft.trim() === saved) return setDraft(undefined)
      save(draft)?.then(
        () => setDraft((now) => (now === draft ? undefined : now)),
        () => {},
      )
    },
  }
}

function useOrderChange(serviceId: string) {
  const change = useServingChange()
  const meanwhile = (to: OrderChange) => ({ parentId: serviceId, change: to })
  return { ...change, meanwhile }
}

function Editor({
  serviceId,
  songListUrl,
  items,
}: {
  serviceId: string
  songListUrl: string
  items: OrderItem[]
}) {
  const { data: kinds = [] } = useQuery(itemKindsOptions)
  const queryClient = useQueryClient()
  const { run, apply, meanwhile } = useOrderChange(serviceId)
  const linkId = useId()
  const [linkError, setLinkError] = useState<string>()
  const link = useDraft(songListUrl, (value) => {
    const url = value.trim()
    if (url && !isWebUrl(url)) {
      setLinkError("A link must start with http:// or https://.")
      return undefined
    }
    setLinkError(undefined)
    return run(() => setSongListUrl({ data: { serviceId, url } }), {
      failure: "The song list link could not be saved",
    })
  })

  function reorder(moved: OrderItem[]) {
    const ids = moved.map((item) => item.id)
    // Shown in the new order at once; reloading after the save puts it back if that fails.
    queryClient.setQueryData(orderOptions(serviceId).queryKey, (old) =>
      old
        ? {
            ...old,
            items: applyOrderChanges(old.items, [
              { type: "reorderItems", ids },
            ]) as typeof old.items,
          }
        : old,
    )
    apply(() => reorderOrderItems({ data: { serviceId, ids } }), {
      failure: "The order could not be changed",
      order: meanwhile({ type: "reorderItems", ids }),
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Label htmlFor={linkId}>Song list link</Label>
        <Input
          id={linkId}
          {...link}
          maxLength={URL_MAX}
          placeholder="https://…"
          autoComplete="off"
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur()
          }}
        />
        {linkError && (
          <p role="alert" className="text-sm text-destructive">
            {linkError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <SortableStack
          id="order-items"
          items={items}
          nameOf={(item) => item.kindName}
          onReorder={reorder}
        >
          {(item, handle) => (
            <ItemCard serviceId={serviceId} item={item} handle={item.unsaved ? null : handle} />
          )}
        </SortableStack>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button className="self-start">
            <PlusIcon />
            Add item
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {kinds.length === 0 && <DropdownMenuItem disabled>No kinds yet</DropdownMenuItem>}
          {kinds.map((kind) => (
            <DropdownMenuItem
              key={kind.id}
              onSelect={() => {
                const id = newId()
                apply(() => addOrderItem({ data: { serviceId, kindId: kind.id, id } }), {
                  failure: `${kind.name} could not be added`,
                  order: meanwhile({
                    type: "addItem",
                    id,
                    kindName: kind.name,
                    behaviour: kind.behaviour,
                  }),
                })
              }}
            >
              {kind.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function ItemCard({
  serviceId,
  item,
  handle,
}: {
  serviceId: string
  item: OrderItem
  handle: ReactNode
}) {
  const { run, meanwhile } = useOrderChange(serviceId)
  const textId = useId()
  const notesId = useId()

  const save = (text: string, notes: string) =>
    run(() => updateOrderItem({ data: { itemId: item.id, text, notes } }), {
      failure: `${item.kindName} could not be saved`,
      order: meanwhile({
        type: "updateItem",
        itemId: item.id,
        text: text.trim() || null,
        notes: notes.trim() || null,
      }),
    })
  const [textError, setTextError] = useState<string>()
  const text = useDraft(item.text ?? "", (value) => {
    const problem = markdownProblem(value)
    setTextError(problem ?? undefined)
    // Kept in the box, unsaved, until it is put right.
    return problem ? undefined : save(value, item.notes ?? "")
  })
  const notes = useDraft(item.notes ?? "", (value) => save(item.text ?? "", value))

  return (
    <Card className={`gap-2 py-3 ${item.unsaved ? "opacity-60" : ""}`}>
      <CardHeader className="flex items-center gap-2 px-3 sm:px-4">
        <h2 className="flex min-w-0 flex-1 items-center gap-2 font-display font-semibold">
          {item.kindName}
          {item.saving && <SavingMark />}
        </h2>
        <DeleteDialog
          title={`Remove ${item.kindName}?`}
          closeAtOnce
          onDelete={() =>
            run(() => removeOrderItem({ data: { itemId: item.id } }), {
              failure: `${item.kindName} could not be removed`,
              order: meanwhile({ type: "removeItem", itemId: item.id }),
            })
          }
          trigger={
            <Button
              variant="ghost"
              size="icon"
              disabled={item.unsaved}
              aria-label={`Remove ${item.kindName}`}
            >
              <Trash2Icon />
            </Button>
          }
        >
          What is filled in on it is removed from this service.
        </DeleteDialog>
        {handle}
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-3 sm:px-4">
        {item.behaviour === "text" ? (
          <div className="flex flex-col gap-1">
            <Label htmlFor={textId} className="sr-only">
              {item.kindName}
            </Label>
            <Textarea
              id={textId}
              {...text}
              maxLength={ITEM_TEXT_MAX}
              disabled={item.unsaved}
              aria-invalid={textError !== undefined}
            />
            {textError ? (
              <p role="alert" className="text-sm text-destructive">
                {textError}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">You can use Markdown.</p>
            )}
          </div>
        ) : (
          <ItemSongs serviceId={serviceId} item={item} />
        )}
        <div className="flex flex-col gap-1">
          <Label htmlFor={notesId}>Notes</Label>
          <Input
            id={notesId}
            {...notes}
            maxLength={ITEM_NOTES_MAX}
            disabled={item.unsaved}
            autoComplete="off"
          />
        </div>
      </CardContent>
    </Card>
  )
}

function ItemSongs({ serviceId, item }: { serviceId: string; item: OrderItem }) {
  const queryClient = useQueryClient()
  const { apply, meanwhile } = useOrderChange(serviceId)
  const itemId = item.id

  function reorder(moved: OrderItem["songs"]) {
    const ids = moved.map((song) => song.id)
    const change = { type: "reorderSongs", itemId, ids } as const
    queryClient.setQueryData(orderOptions(serviceId).queryKey, (old) =>
      old ? { ...old, items: applyOrderChanges(old.items, [change]) as typeof old.items } : old,
    )
    apply(() => reorderItemSongs({ data: { itemId, ids } }), {
      failure: "The songs could not be reordered",
      order: meanwhile(change),
    })
  }

  return (
    <div className="flex flex-col gap-2">
      {item.songs.length > 0 && (
        <div className="flex flex-col overflow-hidden rounded-md border [&>div+div]:border-t">
          <SortableStack
            id={`songs-${itemId}`}
            items={item.songs}
            nameOf={(song) => song.title}
            onReorder={reorder}
          >
            {(song, handle) => (
              <div
                className={`flex items-center gap-2 bg-card px-3 py-2 text-sm ${song.unsaved ? "opacity-60" : ""}`}
              >
                <span className="min-w-0 flex-1 break-words">
                  <SongName song={song} />
                </span>
                {song.unsaved ? (
                  <SavingMark />
                ) : (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${song.title}`}
                      onClick={() =>
                        apply(() => removeItemSong({ data: { id: song.id } }), {
                          failure: `${song.title} could not be removed`,
                          order: meanwhile({ type: "removeSong", id: song.id }),
                        })
                      }
                    >
                      <XIcon />
                    </Button>
                    {handle}
                  </>
                )}
              </div>
            )}
          </SortableStack>
        </div>
      )}
      <SongAdder
        held={item.songs.map((song) => song.songId)}
        disabled={item.unsaved}
        onPick={(song) =>
          apply(() => addItemSong({ data: { itemId, songId: song.songId } }), {
            failure: `${song.title} could not be added`,
            order: meanwhile({ type: "addSong", itemId, tempId: tempId(), song }),
          })
        }
        onNew={({ title, author, url }) => {
          const id = tempId()
          apply(
            () =>
              addNewItemSong({
                data: { itemId, title, author: author ?? "", url: url ?? "" },
              }),
            {
              failure: `${title} could not be added`,
              order: meanwhile({
                type: "addSong",
                itemId,
                tempId: id,
                song: { songId: id, title, author, url },
              }),
            },
          )
        }}
      />
    </div>
  )
}
