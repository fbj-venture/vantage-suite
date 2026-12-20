import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { GripVerticalIcon } from "lucide-react"
import type { ReactNode } from "react"

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/components/ui/card"
import { orderByKeys } from "#/lib/order"

export type SortableCardDef = {
  key: string
  title: string
  /** A line under the title. */
  description?: string
  /** Shown on the title bar, right-aligned, before the drag handle. */
  action?: ReactNode
  children: ReactNode
}

/**
 * A grid of cards the user can drag into their own order: one column on a phone, two from the
 * large breakpoint. Only the grip handle starts a drag, so the card's content stays usable; the
 * handle also works from the keyboard (focus it, press Space, move with the arrow keys, then
 * Space again).
 *
 * `order` is the saved order of card keys (empty for the default, which is the order of `cards`).
 * `onOrderChange` is called with the full new order after a drag; saving it is up to the caller.
 */
export function SortableCards({
  id,
  cards,
  order,
  onOrderChange,
}: {
  id: string
  cards: SortableCardDef[]
  order: readonly string[]
  onOrderChange: (order: string[]) => void
}) {
  const items = orderByKeys(cards, order, (card) => card.key)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const keys = items.map((card) => card.key)
    onOrderChange(arrayMove(keys, keys.indexOf(String(active.id)), keys.indexOf(String(over.id))))
  }

  return (
    <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((card) => card.key)} strategy={rectSortingStrategy}>
        {/* grid-cols-1 is minmax(0, 1fr), so a wide child can never push the column past the screen. */}
        <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
          {items.map((card) => (
            <SortableCard key={card.key} card={card} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}

function SortableCard({ card }: { card: SortableCardDef }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: card.key })

  return (
    <Card
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "relative z-10 min-w-0 opacity-80 shadow-lg" : "min-w-0"}
    >
      <CardHeader>
        <CardTitle className="text-lg">{card.title}</CardTitle>
        {/* Spans both columns, so it runs the full width of the card, under the title and the actions. */}
        {card.description && (
          <CardDescription className="col-span-2">{card.description}</CardDescription>
        )}
        <CardAction className="row-span-1 flex items-center gap-3">
          {card.action}
          <button
            type="button"
            ref={setActivatorNodeRef}
            aria-label={`Reorder ${card.title}`}
            className="cursor-grab touch-none rounded border border-border bg-background/60 p-1 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
            {...attributes}
            {...listeners}
          >
            <GripVerticalIcon className="size-4" />
          </button>
        </CardAction>
      </CardHeader>
      <CardContent className="min-w-0">{card.children}</CardContent>
    </Card>
  )
}
