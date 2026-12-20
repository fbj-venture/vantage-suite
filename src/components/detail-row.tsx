import type { ReactNode } from "react"

import { Switch } from "#/components/ui/switch"

/** Classes for a `<dl>` whose rows use `fitLabel`: a label column as narrow as the longest label. */
export const FIT_LABEL_LIST = "grid grid-cols-[max-content_1fr] gap-x-3 divide-y"

/**
 * One label and value in a details list. Put rows in a `<dl>`. Empty values show a dash. Long
 * values (an email address, say) wrap instead of overflowing.
 *
 * By default the label column is a fixed 9rem. With `fitLabel` the labels never wrap and the label
 * column shrinks to the longest one, leaving the rest for the values; the `<dl>` must then have
 * the `FIT_LABEL_LIST` classes, which the rows share their columns from.
 */
export function DetailRow({
  label,
  children,
  fitLabel = false,
}: {
  label: string
  children?: ReactNode
  fitLabel?: boolean
}) {
  const empty = children === undefined || children === null || children === ""
  return (
    <div
      className={
        fitLabel
          ? "col-span-2 grid grid-cols-subgrid items-baseline py-1.5 text-sm"
          : "grid grid-cols-[9rem_1fr] items-baseline gap-3 py-1.5 text-sm"
      }
    >
      <dt
        className={fitLabel ? "whitespace-nowrap text-muted-foreground" : "text-muted-foreground"}
      >
        {label}
      </dt>
      <dd className="min-w-0 [overflow-wrap:anywhere]">
        {empty ? <span className="text-muted-foreground">-</span> : children}
      </dd>
    </div>
  )
}

/**
 * A yes/no value in a details list, shown as a switch the user cannot change. It is disabled, but
 * kept at full strength (not dimmed) because it is an answer to read, not a control that is
 * unavailable. Screen readers get "<label>, on/off".
 */
export function ReadOnlySwitch({ label, checked }: { label: string; checked: boolean }) {
  return (
    <Switch
      checked={checked}
      disabled
      aria-label={label}
      className="disabled:cursor-default disabled:opacity-100"
    />
  )
}
