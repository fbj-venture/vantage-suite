import type { AnyFieldApi } from "@tanstack/react-form"

import { Field, FieldError, FieldLabel } from "#/components/ui/field"
import { Input } from "#/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select"

/** The first message of a TanStack Form field that has been touched and is not valid. */
const fieldInvalid = (field: AnyFieldApi) => field.state.meta.isTouched && !field.state.meta.isValid

/** A text box bound to a TanStack Form field, with its label and error message. */
export function TextInputField({
  field,
  label,
  inputMode,
  placeholder,
  className,
  disabled,
}: {
  field: AnyFieldApi
  label: string
  inputMode?: "numeric" | "text" | "tel" | "email"
  placeholder?: string
  className?: string
  disabled?: boolean
}) {
  const invalid = fieldInvalid(field)
  return (
    <Field data-invalid={invalid} className={className}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <Input
        id={field.name}
        name={field.name}
        inputMode={inputMode}
        placeholder={placeholder}
        disabled={disabled}
        value={field.state.value as string}
        onBlur={field.handleBlur}
        onChange={(event) => field.handleChange(event.target.value)}
        aria-invalid={invalid}
      />
      {invalid && <FieldError errors={field.state.meta.errors} />}
    </Field>
  )
}

/** Radix Select cannot hold an empty value, so "not set" travels as this. */
const NOT_SET = "__not_set__"

/** A choice from a short list, with a "Not set" option, bound to a TanStack Form field. */
export function SelectField({
  field,
  label,
  options,
  className,
  onValueChange,
}: {
  field: AnyFieldApi
  label: string
  options: readonly { value: string; label: string }[]
  className?: string
  /** Runs after the field takes the new value; "" means Not set. */
  onValueChange?: (value: string) => void
}) {
  const invalid = fieldInvalid(field)
  const value = field.state.value as string
  return (
    <Field data-invalid={invalid} className={className}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <Select
        value={value === "" ? NOT_SET : value}
        onValueChange={(next) => {
          const chosen = next === NOT_SET ? "" : next
          field.handleChange(chosen)
          onValueChange?.(chosen)
        }}
      >
        <SelectTrigger id={field.name} className="w-full" aria-invalid={invalid}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NOT_SET}>Not set</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {invalid && <FieldError errors={field.state.meta.errors} />}
    </Field>
  )
}

export const MONTH_OPTIONS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
].map((label, index) => ({ value: String(index + 1), label }))
