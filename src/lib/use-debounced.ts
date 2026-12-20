import { useEffect, useState } from "react"

/** The value after waiting until it has stopped changing for `delayMs`. */
export function useDebounced<T>(value: T, delayMs = 400) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}
