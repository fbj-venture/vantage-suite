/*
 * How the people list shows names. A choice about this screen rather than about which people are
 * listed, so it is kept in this browser and not in the address.
 */
import { useSyncExternalStore } from "react"

import type { NameStyle } from "./people-list"

const KEY = "people-list-names"

export function readNameStyle(): NameStyle | undefined {
  try {
    const value = localStorage.getItem(KEY)
    return value === "full" || value === "last-first" ? value : undefined
  } catch {
    // Storage can be missing or blocked; the usual style then.
    return undefined
  }
}

const listeners = new Set<() => void>()

/** Keeps the choice; `undefined` is the usual style, so nothing is stored for it. */
export function saveNameStyle(style: NameStyle | undefined) {
  try {
    if (style) localStorage.setItem(KEY, style)
    else localStorage.removeItem(KEY)
  } catch {
    // Not kept, so the choice does not take.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** The stored choice. The server has no storage, so it renders the usual style. */
export const useNameStyle = () => useSyncExternalStore(subscribe, readNameStyle, () => undefined)
