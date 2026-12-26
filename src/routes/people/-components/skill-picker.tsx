import { useQuery } from "@tanstack/react-query"
import { PlusIcon } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { Input } from "#/components/ui/input"
import {
  isValidSkill,
  SKILL_BATCH_LIMIT,
  SKILL_MAX_LENGTH,
  skillKey,
  splitSkills,
  tidySkill,
} from "#/lib/skill-text"
import { useDebounced } from "#/lib/use-debounced"
import { useListKeyboard } from "#/lib/use-list-keyboard"
import { skillSuggestionsOptions } from "./skills.queries"

export type Skill = { id: string; name: string }

/**
 * A box that suggests existing skills while the user types. `chosen` are those already picked, and
 * are not offered again. With `onAdd`, new skills can be typed too: Enter or a comma adds what is
 * typed, pasting a list adds each one, and `Add "…"` is the last choice. Without it only existing
 * skills can be picked, and Enter picks the first.
 */
export function SkillPicker({
  label,
  placeholder,
  chosen,
  onPick,
  onAdd,
}: {
  label: string
  placeholder: string
  chosen: Skill[]
  onPick: (skill: Skill) => void
  onAdd?: (names: string[]) => void
}) {
  const [text, setText] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const keyboard = useListKeyboard(inputRef)

  const typed = tidySkill(text)
  const term = tidySkill(useDebounced(text, 200))
  const { data } = useQuery({ ...skillSuggestionsOptions(term), enabled: term !== "" })
  // Only once they are for what is in the box, so a stale list is never offered.
  const found = typed !== "" && term === typed ? data : undefined

  const have = new Set(chosen.map((skill) => skillKey(skill.name)))
  const suggestions = (found ?? []).filter((skill) => !have.has(skillKey(skill.name)))
  const exists = (found ?? []).some((skill) => skillKey(skill.name) === skillKey(typed))
  const offerNew = onAdd && found && !exists && !have.has(skillKey(typed)) && isValidSkill(typed)

  /** Adds the skills in `value`; false, leaving the box as it is, when one of them is not valid. */
  function add(value: string) {
    if (!onAdd) return false
    const names = splitSkills(value)
    const bad = names.find((name) => !isValidSkill(name))
    if (bad !== undefined || names.length > SKILL_BATCH_LIMIT) {
      toast.error(
        bad === undefined
          ? `Add at most ${SKILL_BATCH_LIMIT} skills at a time.`
          : `“${bad}” cannot be a skill. Use up to ${SKILL_MAX_LENGTH} letters, numbers, spaces and + # & . - / ' ( )`,
      )
      return false
    }
    const fresh = names.filter((name) => !have.has(skillKey(name)))
    if (fresh.length > 0) onAdd(fresh)
    setText("")
    return true
  }

  function pick(skill: Skill) {
    onPick(skill)
    setText("")
    inputRef.current?.focus()
  }

  return (
    <div className="flex flex-col gap-1">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (onAdd) add(text)
          else if (suggestions[0]) pick(suggestions[0])
        }}
      >
        <Input
          ref={inputRef}
          value={text}
          onChange={(event) => {
            const value = event.target.value
            // A comma finishes a skill.
            if (onAdd && value.endsWith(",") && add(value)) return
            setText(value)
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text")
            if (onAdd && /[,\n]/.test(pasted) && add(pasted)) event.preventDefault()
          }}
          onKeyDown={keyboard.onInputKeyDown}
          placeholder={placeholder}
          aria-label={label}
          autoComplete="off"
        />
      </form>

      {(suggestions.length > 0 || offerNew) && (
        <ul className="flex flex-col divide-y rounded-md border text-sm">
          {suggestions.map((skill, index) => (
            <li key={skill.id}>
              <button
                type="button"
                {...keyboard.itemProps(index)}
                onClick={() => pick(skill)}
                className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <span className="min-w-0 truncate">{skill.name}</span>
                <span className="text-muted-foreground">({skill.people})</span>
              </button>
            </li>
          ))}
          {offerNew && (
            <li>
              <button
                type="button"
                {...keyboard.itemProps(suggestions.length)}
                onClick={() => {
                  add(typed)
                  inputRef.current?.focus()
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left font-medium outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <PlusIcon className="size-4 shrink-0" />
                Add “{typed}”
              </button>
            </li>
          )}
        </ul>
      )}
      {!onAdd && found && suggestions.length === 0 && !exists && (
        <p className="text-sm text-muted-foreground">No skill matches “{typed}”.</p>
      )}
    </div>
  )
}
