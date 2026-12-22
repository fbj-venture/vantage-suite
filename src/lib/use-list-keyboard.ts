import { useRef, type KeyboardEvent, type RefObject } from "react"

/** Where an arrow key goes from result `index` of `count`: another result, the box, or nowhere. */
export function arrowTarget(key: string, index: number, count: number) {
  if (key === "ArrowDown") return (index + 1) % count
  if (key === "ArrowUp") return index === 0 ? "input" : index - 1
  return null
}

/**
 * Keyboard movement for a search box with a list of result buttons under it. Down from the box
 * goes to the first result. In the list, Up and Down move between results, Up from the first goes
 * back to the box, and Down from the last loops round to the first. Enter is the button's own.
 * Disabled results are skipped.
 */
export function useListKeyboard(inputRef: RefObject<HTMLInputElement | null>) {
  const items = useRef<(HTMLButtonElement | null)[]>([])
  const usable = () => items.current.filter((item) => item !== null && !item.disabled)

  return {
    onInputKeyDown: (event: KeyboardEvent) => {
      const first = usable()[0]
      if (event.key !== "ArrowDown" || !first) return
      event.preventDefault()
      first.focus()
    },
    itemProps: (index: number) => ({
      ref: (element: HTMLButtonElement | null) => {
        items.current[index] = element
      },
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        const list = usable()
        const target = arrowTarget(event.key, list.indexOf(event.currentTarget), list.length)
        if (target === null) return
        event.preventDefault()
        if (target === "input") inputRef.current?.focus()
        else list[target]?.focus()
      },
    }),
  }
}
