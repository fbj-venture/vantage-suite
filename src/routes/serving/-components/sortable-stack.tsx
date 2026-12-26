import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { GripVerticalIcon } from "lucide-react"
import type { ReactNode } from "react"

/**
 * A column the user can drag into another order, by a grip that also works from the keyboard. Each
 * item is drawn by `children`, which places the grip. There is no grip when there is one item.
 */
export function SortableStack<T extends { id: string }>({
  id,
  items,
  nameOf,
  onReorder,
  children,
}: {
  id: string
  items: T[]
  nameOf: (item: T) => string
  /** Called with the items in their new order. Saving it is up to the caller. */
  onReorder: (items: T[]) => void
  children: (item: T, handle: ReactNode) => ReactNode
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const ids = items.map((item) => item.id)
  // What screen readers are told, by name and place rather than id.
  const name = (of: UniqueIdentifier) => {
    const item = items.find((i) => i.id === of)
    return item ? nameOf(item) : "item"
  }
  const place = (of: UniqueIdentifier) => `position ${ids.indexOf(String(of)) + 1} of ${ids.length}`

  function drop({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    onReorder(arrayMove(items, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))
  }

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={drop}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${name(active.id)}, ${place(active.id)}.`,
          onDragOver: ({ active, over }) =>
            over ? `${name(active.id)} is at ${place(over.id)}.` : undefined,
          onDragEnd: ({ active, over }) =>
            over ? `Dropped ${name(active.id)} at ${place(over.id)}.` : undefined,
          onDragCancel: ({ active }) => `Moving ${name(active.id)} was cancelled.`,
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {items.map((item) => (
          <SortableItem key={item.id} id={item.id} name={nameOf(item)} movable={items.length > 1}>
            {(handle) => children(item, handle)}
          </SortableItem>
        ))}
      </SortableContext>
    </DndContext>
  )
}

function SortableItem({
  id,
  name,
  movable,
  children,
}: {
  id: string
  name: string
  movable: boolean
  children: (handle: ReactNode) => ReactNode
}) {
  const sortable = useSortable({ id, disabled: !movable })

  return (
    <div
      ref={sortable.setNodeRef}
      // Translate only: items differ in height, and would otherwise be stretched.
      style={{
        transform: CSS.Translate.toString(sortable.transform),
        transition: sortable.transition,
      }}
      className={sortable.isDragging ? "relative z-10 opacity-80" : undefined}
    >
      {children(
        movable && (
          <button
            type="button"
            ref={sortable.setActivatorNodeRef}
            {...sortable.attributes}
            {...sortable.listeners}
            aria-label={`Move ${name}`}
            className="cursor-grab touch-none rounded border border-border bg-background/60 p-1 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
          >
            <GripVerticalIcon className="size-4" />
          </button>
        ),
      )}
    </div>
  )
}
