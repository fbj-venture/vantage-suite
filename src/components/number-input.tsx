import { MinusIcon, PlusIcon } from "lucide-react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "#/components/ui/input-group"
import { stepNumber } from "#/lib/step-number"
import { cn } from "#/lib/utils"

/** A whole number, typed or stepped with the buttons. The value is the field's text. */
export function NumberInput({
  id,
  value,
  onChange,
  min,
  max,
  required,
  className,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  min: number
  max: number
  required?: boolean
  className?: string
}) {
  const step = (by: number) => onChange(stepNumber(value, by, min, max))

  return (
    <InputGroup className={cn("w-32", className)}>
      <InputGroupAddon>
        <InputGroupButton
          size="icon-xs"
          aria-label="Decrease"
          disabled={Number(value) <= min}
          onClick={() => step(-1)}
        >
          <MinusIcon />
        </InputGroupButton>
      </InputGroupAddon>
      <InputGroupInput
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        // The buttons beside it replace the browser's own arrows.
        className="[appearance:textfield] text-center [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          aria-label="Increase"
          disabled={Number(value) >= max}
          onClick={() => step(1)}
        >
          <PlusIcon />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
