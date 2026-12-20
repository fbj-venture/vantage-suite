/**
 * Puts items in a saved order: items whose key is in `savedOrder` come first, in that order; any
 * others (newly added) follow in their original order. Keys in `savedOrder` with no item are
 * ignored. Does not change the array it is given.
 */
export function orderByKeys<T>(
  items: readonly T[],
  savedOrder: readonly string[],
  key: (item: T) => string,
): T[] {
  const position = (item: T) => {
    const index = savedOrder.indexOf(key(item))
    return index === -1 ? Number.MAX_SAFE_INTEGER : index
  }
  // Array.prototype.sort is stable, so items with no saved position keep their relative order.
  return [...items].sort((a, b) => position(a) - position(b))
}

/**
 * The full card order after the user reorders the cards they can see. `fullOrder` is every key as
 * it is now (hidden ones included); `visibleOrder` is the visible keys in their new order. The
 * visible keys are put into the visible positions in that order, and each hidden key stays where
 * it was, so showing a card again puts it back in its place.
 */
export function mergeVisibleOrder(
  fullOrder: readonly string[],
  visibleOrder: readonly string[],
): string[] {
  const visible = new Set(visibleOrder)
  const queue = [...visibleOrder]
  return fullOrder.map((key) => (visible.has(key) ? queue.shift()! : key))
}
