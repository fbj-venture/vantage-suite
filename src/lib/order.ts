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
