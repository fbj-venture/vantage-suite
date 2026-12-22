import { useForm } from "@tanstack/react-form"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import * as v from "valibot"

import { PasswordInput } from "#/components/password-input"
import { PASSWORD_RULES_HINT } from "#/lib/validators/password"
import { Button } from "#/components/ui/button"
import { DialogClose, DialogFooter } from "#/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "#/components/ui/field"
import { Input } from "#/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "#/components/ui/select"
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group"
import { createUserAccount } from "./new-user.fn"
import { ProfileSchema, ROLES, type Role } from "./schemas/profile"
import {
  confirmPasswordError,
  NewUserSchema,
  passwordError,
  type EmailVerification,
  type NewUserInput,
} from "./schemas/new-user"

const ROLE_LABELS: Record<Role, string> = { user: "User", admin: "Admin" }

const initial: NewUserInput = {
  name: "",
  email: "",
  role: "user",
  emailVerification: "send",
  password: "",
  confirmPassword: "",
}

const VERIFICATION_OPTIONS: { value: EmailVerification; title: string; hint: string }[] = [
  {
    value: "send",
    title: "Email them a link to choose their own password",
    hint: "We set no password. Using the link verifies their email, and they cannot sign in until they do.",
  },
  {
    value: "verified",
    title: "Mark the email as verified",
    hint: "They can sign in straight away with the password below.",
  },
]

/**
 * The new account form. On its own it is "add manually"; given a person (Select person) it
 * starts with their name and email, and links the account to them.
 */
export function NewUserForm({
  onDone,
  person,
}: {
  onDone: () => void
  person?: { id: string; name: string; email: string }
}) {
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)
  // One show/hide state for the password and its confirmation.
  const [showPassword, setShowPassword] = useState(false)

  const form = useForm({
    defaultValues: person
      ? { ...initial, name: person.name, email: person.email, personId: person.id }
      : initial,
    // Each field is checked on its own when it loses focus (see the validators on each field
    // below). Submit checks everything, which also covers fields the user never visited.
    validators: { onSubmit: NewUserSchema },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const result = await createUserAccount({ data: value })
      if (!result.ok) {
        setServerError(result.error)
        return
      }
      // Refresh the users list.
      await queryClient.invalidateQueries({ queryKey: ["admin"] })
      if (result.warning) {
        // Account exists but the email failed: keep the dialog open so the message is read.
        setServerError(result.warning)
        return
      }
      onDone()
    },
  })

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
      className="flex flex-col gap-6"
    >
      <FieldGroup>
        <form.Field name="name" validators={{ onBlur: ProfileSchema.entries.name }}>
          {(field) => {
            const invalid = field.state.meta.isTouched && !field.state.meta.isValid
            return (
              <Field data-invalid={invalid}>
                <FieldLabel htmlFor={`new-${field.name}`}>Name</FieldLabel>
                <Input
                  id={`new-${field.name}`}
                  name={field.name}
                  autoComplete="off"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                  aria-invalid={invalid}
                />
                {invalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            )
          }}
        </form.Field>

        <form.Field
          name="email"
          validators={{
            // Checked when the field is left, then re-checked on every change after that, so the
            // message clears as soon as the address is fixed (and not while first typing it).
            onBlur: ProfileSchema.entries.email,
            onChange: ({ value, fieldApi }) => {
              if (!fieldApi.state.meta.isBlurred) return undefined
              const result = v.safeParse(ProfileSchema.entries.email, value)
              return result.success ? undefined : { message: result.issues[0].message }
            },
          }}
        >
          {(field) => {
            const invalid = field.state.meta.isTouched && !field.state.meta.isValid
            return (
              <Field data-invalid={invalid}>
                <FieldLabel htmlFor={`new-${field.name}`}>Email</FieldLabel>
                <Input
                  id={`new-${field.name}`}
                  name={field.name}
                  type="email"
                  autoComplete="off"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                  aria-invalid={invalid}
                />
                {invalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            )
          }}
        </form.Field>

        <form.Field name="role" validators={{ onBlur: ProfileSchema.entries.role }}>
          {(field) => {
            const invalid = field.state.meta.isTouched && !field.state.meta.isValid
            return (
              <Field data-invalid={invalid}>
                <FieldLabel htmlFor={`new-${field.name}`}>Role</FieldLabel>
                <Select
                  value={field.state.value}
                  onValueChange={(value) => field.handleChange(value as Role)}
                >
                  <SelectTrigger id={`new-${field.name}`} className="w-full" aria-invalid={invalid}>
                    <SelectValue placeholder="Choose a role" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((role) => (
                      <SelectItem key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {invalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            )
          }}
        </form.Field>

        <form.Field name="emailVerification">
          {(field) => (
            <Field>
              <FieldLabel>Email verification</FieldLabel>
              <RadioGroup
                value={field.state.value}
                onValueChange={(value) => {
                  field.handleChange(value as EmailVerification)
                  // The password field disappears in "send" mode, so don't leave a hidden value.
                  if (value === "send") {
                    form.setFieldValue("password", "")
                    form.setFieldValue("confirmPassword", "")
                  }
                }}
                className="gap-2"
              >
                {VERIFICATION_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    htmlFor={`new-verification-${option.value}`}
                    className="flex cursor-pointer items-start gap-3 rounded-md border p-3 has-[[data-state=checked]]:border-ring"
                  >
                    <RadioGroupItem
                      id={`new-verification-${option.value}`}
                      value={option.value}
                      className="mt-0.5"
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium">{option.title}</span>
                      <span className="text-sm text-muted-foreground">{option.hint}</span>
                    </span>
                  </label>
                ))}
              </RadioGroup>
            </Field>
          )}
        </form.Field>

        <form.Subscribe selector={(state) => state.values.emailVerification}>
          {(emailVerification) =>
            emailVerification === "verified" && (
              <>
                <form.Field
                  name="password"
                  validators={{
                    // Checked as the password is typed, and again when the field is left.
                    onChange: ({ value, fieldApi }) =>
                      passwordError(fieldApi.form.getFieldValue("emailVerification"), value),
                    onBlur: ({ value, fieldApi }) =>
                      passwordError(fieldApi.form.getFieldValue("emailVerification"), value),
                  }}
                >
                  {(field) => {
                    const invalid = field.state.meta.isTouched && !field.state.meta.isValid
                    return (
                      <Field data-invalid={invalid}>
                        <FieldLabel htmlFor={`new-${field.name}`}>Initial password</FieldLabel>
                        <PasswordInput
                          id={`new-${field.name}`}
                          name={field.name}
                          autoComplete="new-password"
                          visible={showPassword}
                          onVisibleChange={setShowPassword}
                          value={field.state.value}
                          onBlur={field.handleBlur}
                          onChange={(event) => field.handleChange(event.target.value)}
                          aria-invalid={invalid}
                        />
                        {invalid ? (
                          <FieldError errors={field.state.meta.errors} />
                        ) : (
                          <FieldDescription>
                            {PASSWORD_RULES_HINT} Give it to them securely.
                          </FieldDescription>
                        )}
                      </Field>
                    )
                  }}
                </form.Field>

                <form.Field
                  name="confirmPassword"
                  validators={{
                    // Checked as it is typed and when left, and re-checked whenever the password changes
                    // or is left, so editing the password after confirming flags a mismatch at once.
                    onChangeListenTo: ["password"],
                    onBlurListenTo: ["password"],
                    onChange: ({ value, fieldApi }) =>
                      confirmPasswordError(
                        fieldApi.form.getFieldValue("emailVerification"),
                        fieldApi.form.getFieldValue("password"),
                        value,
                      ),
                    onBlur: ({ value, fieldApi }) =>
                      confirmPasswordError(
                        fieldApi.form.getFieldValue("emailVerification"),
                        fieldApi.form.getFieldValue("password"),
                        value,
                      ),
                  }}
                >
                  {(field) => {
                    const invalid = field.state.meta.isTouched && !field.state.meta.isValid
                    return (
                      <Field data-invalid={invalid}>
                        <FieldLabel htmlFor={`new-${field.name}`}>Confirm password</FieldLabel>
                        <PasswordInput
                          id={`new-${field.name}`}
                          name={field.name}
                          autoComplete="new-password"
                          visible={showPassword}
                          showToggle={false}
                          value={field.state.value}
                          onBlur={field.handleBlur}
                          onChange={(event) => field.handleChange(event.target.value)}
                          aria-invalid={invalid}
                        />
                        {invalid && <FieldError errors={field.state.meta.errors} />}
                      </Field>
                    )
                  }}
                </form.Field>
              </>
            )
          }
        </form.Subscribe>
      </FieldGroup>

      {serverError && <FieldError>{serverError}</FieldError>}

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating…" : "Create user"}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  )
}
