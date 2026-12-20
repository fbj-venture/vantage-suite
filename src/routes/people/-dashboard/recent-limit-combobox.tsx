import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "#/components/ui/combobox"
import {
  DEFAULT_RECENT_PEOPLE_LIMIT,
  RECENT_PEOPLE_LIMIT_MAX,
  RECENT_PEOPLE_LIMIT_MIN,
  RECENT_PEOPLE_LIMIT_OPTIONS,
} from "#/lib/preferences"
import { usePreferences, useSavePreferences } from "#/lib/use-preferences"
import { recentPeopleQuery } from "./dashboard.queries"

const OPTIONS = RECENT_PEOPLE_LIMIT_OPTIONS.map(String)

/**
 * How many recent people to remember. A combobox: pick 5, 7, 10 or 15 from the list, or type any
 * whole number from 1 to 20. Saved to the user's preferences.
 *
 * A picked value is saved at once. A typed one is saved when the user presses Enter, or leaves the
 * box or closes the list, not on every keystroke ("1" on the way to "15" would otherwise be saved).
 * Anything that is not a whole number in range is put back to the saved value.
 */
export function RecentLimitCombobox({ userId }: { userId: string }) {
  const queryClient = useQueryClient()
  const { peopleRecentLimit } = usePreferences(userId)
  const savePreferences = useSavePreferences(userId)
  const saved = peopleRecentLimit ?? DEFAULT_RECENT_PEOPLE_LIMIT

  const [text, setText] = useState(String(saved))
  const [open, setOpen] = useState(false)
  // Follow the saved value when it changes (another tab, a failed save put it back).
  useEffect(() => setText(String(saved)), [saved])

  function commit(raw: string) {
    const value = Number(raw)
    const valid =
      raw.trim() !== "" &&
      Number.isInteger(value) &&
      value >= RECENT_PEOPLE_LIMIT_MIN &&
      value <= RECENT_PEOPLE_LIMIT_MAX
    if (!valid) {
      toast.error(
        `Enter a whole number from ${RECENT_PEOPLE_LIMIT_MIN} to ${RECENT_PEOPLE_LIMIT_MAX}.`,
      )
      setText(String(saved))
      return
    }
    setText(String(value))
    if (value === saved) return
    savePreferences({ peopleRecentLimit: value })
      .then(() => queryClient.invalidateQueries({ queryKey: recentPeopleQuery.queryKey }))
      .catch(() => toast.error("That setting could not be saved."))
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor="people-recent-limit" className="text-muted-foreground">
        Remember
      </label>
      <Combobox
        items={OPTIONS}
        // Every option stays listed whatever has been typed.
        autoComplete="none"
        value={OPTIONS.includes(String(saved)) ? String(saved) : null}
        onValueChange={(value) => {
          if (value) commit(value)
        }}
        inputValue={text}
        onInputValueChange={(value, details) => {
          // Only typing changes the text; the box's own resets (on close, say) are ignored.
          if (details.reason === "input-change") setText(value)
        }}
        open={open}
        onOpenChange={(next, details) => {
          setOpen(next)
          // Closing by picking an item is handled by onValueChange.
          if (!next && details.reason !== "item-press") commit(text)
        }}
      >
        <ComboboxInput
          id="people-recent-limit"
          inputMode="numeric"
          className="w-24"
          onBlur={() => {
            if (!open) commit(text)
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit(text)
          }}
        />
        <ComboboxContent>
          <ComboboxList>
            {(item: string) => (
              <ComboboxItem key={item} value={item}>
                {item}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <span className="text-muted-foreground">people</span>
    </div>
  )
}
