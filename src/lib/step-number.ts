/** The number in a text field moved by `step`, kept from `min` to `max`. */
export function stepNumber(value: string, step: number, min: number, max: number) {
  const current = Number.parseInt(value, 10)
  if (Number.isNaN(current)) return String(min)
  return String(Math.min(Math.max(current + step, min), max))
}
