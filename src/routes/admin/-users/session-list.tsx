import { useState } from "react"

import { Button } from "#/components/ui/button"
import { formatIsoDateTime } from "#/lib/date-format"
import type { UserDetail } from "./user.fn"

const STEP = 5

/** Where a user is signed in, newest first: five, then five more each time the ellipsis is pressed. */
export function SessionList({ sessions }: { sessions: UserDetail["sessions"] }) {
  const [count, setCount] = useState(STEP)
  const more = Math.min(sessions.length - count, STEP)

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {sessions.slice(0, count).map((s) => (
          <li key={s.id} className="rounded-md border p-2">
            <p>Signed in {formatIsoDateTime(s.createdAt)}</p>
            <p className="text-xs text-muted-foreground">
              Expires {formatIsoDateTime(s.expiresAt)}
              {s.ipAddress ? ` - ${s.ipAddress}` : ""}
              {s.impersonatedBy ? " - impersonated" : ""}
            </p>
            {s.userAgent && (
              <p className="truncate text-xs text-muted-foreground" title={s.userAgent}>
                {s.userAgent}
              </p>
            )}
          </li>
        ))}
      </ul>
      {more > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="self-center"
          aria-label={`Show ${more} more session${more === 1 ? "" : "s"}`}
          onClick={() => setCount(count + STEP)}
        >
          …
        </Button>
      )}
    </div>
  )
}
