import { XIcon } from "lucide-react"

import { Badge } from "#/components/ui/badge"
import type { Skill } from "./skill-picker"

/** Skills as equal-sized tags, each with a remove button when `onRemove` is given. */
export function SkillTags({
  skills,
  onRemove,
  disabled,
}: {
  skills: Skill[]
  onRemove?: (skill: Skill) => void
  disabled?: boolean
}) {
  return (
    <ul className="flex flex-wrap gap-2">
      {skills.map((skill) => (
        <li key={skill.id}>
          <Badge variant="secondary" className="gap-1 text-sm">
            {skill.name}
            {onRemove && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onRemove(skill)}
                aria-label={`Remove ${skill.name}`}
                className="pointer-events-auto rounded-full outline-none hover:text-destructive focus-visible:ring-2 disabled:opacity-50"
              >
                <XIcon className="size-3" />
              </button>
            )}
          </Badge>
        </li>
      ))}
    </ul>
  )
}
