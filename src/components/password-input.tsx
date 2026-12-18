import { cn } from "cn"
import { EyeIcon, EyeOffIcon } from "lucide-react"
import { useState } from "react"

import { Input } from "#/components/ui/input"

type PasswordInputProps = Omit<React.ComponentProps<typeof Input>, "type"> & {
  /** Control whether the text is shown. Leave out and the input keeps its own state. */
  visible?: boolean
  onVisibleChange?: (visible: boolean) => void
  /** Show the eye button. Turn off for an input whose visibility is driven by another one. */
  showToggle?: boolean
}

/**
 * A password field with a show/hide button. Switches the input between type "password" and
 * "text". Everything else (value, onChange, aria-invalid, ...) passes straight to the Input.
 *
 * Pass `visible` and `onVisibleChange` to share one show/hide state between several inputs,
 * e.g. a password and its confirmation, and `showToggle={false}` on all but one of them.
 */
export function PasswordInput({
  className,
  visible: visibleProp,
  onVisibleChange,
  showToggle = true,
  ...props
}: PasswordInputProps) {
  const [ownVisible, setOwnVisible] = useState(false)
  const visible = visibleProp ?? ownVisible

  function toggle() {
    const next = !visible
    setOwnVisible(next)
    onVisibleChange?.(next)
  }

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cn(showToggle && "pr-10", className)}
      />
      {showToggle && (
        <button
          type="button"
          onClick={toggle}
          // Keep focus in the input when the button is pressed, so toggling doesn't count as
          // leaving the field (and trigger its blur validation).
          onMouseDown={(event) => event.preventDefault()}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {visible ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
        </button>
      )}
    </div>
  )
}
