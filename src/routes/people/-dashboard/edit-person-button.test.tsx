import { isValidElement, type ReactNode } from "react"
import { describe, expect, it, vi } from "vite-plus/test"

import { EditPersonButton } from "./edit-person-button"

/** The click handler of whatever in the tree has one. */
function clickHandler(node: ReactNode): (() => void) | undefined {
  if (!isValidElement<{ onClick?: () => void; children?: ReactNode }>(node)) return undefined
  if (node.props.onClick) return node.props.onClick
  return [node.props.children].flat().map(clickHandler).find(Boolean)
}

describe("EditPersonButton", () => {
  it("tells its card that the person was chosen", () => {
    const onSelect = vi.fn()
    clickHandler(EditPersonButton({ personId: "p", name: "Ann", onSelect }))?.()
    expect(onSelect).toHaveBeenCalledWith("p")
  })
})
