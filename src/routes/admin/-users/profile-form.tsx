import { revalidateLogic, useForm } from "@tanstack/react-form"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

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
import { updateUserProfile } from "./profile.fn"
import { ProfileSchema, ROLES, type ProfileInput, type Role } from "./schemas/profile"

type ProfileUser = { id: string; name: string; email: string; role: string | null }

const ROLE_LABELS: Record<Role, string> = { user: "User", admin: "Admin" }

export function ProfileForm({ user, onDone }: { user: ProfileUser; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const initial: ProfileInput = {
    name: user.name,
    email: user.email,
    role: user.role === "admin" ? "admin" : "user",
  }

  const form = useForm({
    defaultValues: initial,
    // Validate on submit first, then re-validate as the user edits.
    validationLogic: revalidateLogic({ mode: "submit", modeAfterSubmission: "change" }),
    validators: { onDynamic: ProfileSchema },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const result = await updateUserProfile({ data: { userId: user.id, ...value } })
      if (!result.ok) {
        setServerError(result.error)
        return
      }
      // Refresh this user's page and the users list.
      await queryClient.invalidateQueries({ queryKey: ["admin"] })
      if (result.warning) {
        // Saved, but a follow-up step failed: keep the dialog open so the message is read.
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
        <form.Field name="name">
          {(field) => {
            const invalid = field.state.meta.isTouched && !field.state.meta.isValid
            return (
              <Field data-invalid={invalid}>
                <FieldLabel htmlFor={field.name}>Name</FieldLabel>
                <Input
                  id={field.name}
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

        <form.Field name="email">
          {(field) => {
            const invalid = field.state.meta.isTouched && !field.state.meta.isValid
            const changed = field.state.value.trim().toLowerCase() !== user.email.toLowerCase()
            return (
              <Field data-invalid={invalid}>
                <FieldLabel htmlFor={field.name}>Email</FieldLabel>
                <Input
                  id={field.name}
                  name={field.name}
                  type="email"
                  autoComplete="off"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                  aria-invalid={invalid}
                />
                {invalid ? (
                  <FieldError errors={field.state.meta.errors} />
                ) : (
                  changed && (
                    <FieldDescription>
                      Changing the email address signs them out everywhere and marks it as
                      unverified. We email a verification link to the new address, and they must use
                      it before they can sign in again.
                    </FieldDescription>
                  )
                )}
              </Field>
            )
          }}
        </form.Field>

        <form.Field name="role">
          {(field) => {
            const invalid = field.state.meta.isTouched && !field.state.meta.isValid
            return (
              <Field data-invalid={invalid}>
                <FieldLabel htmlFor={field.name}>Role</FieldLabel>
                <Select
                  value={field.state.value}
                  onValueChange={(value) => field.handleChange(value as Role)}
                >
                  <SelectTrigger id={field.name} className="w-full" aria-invalid={invalid}>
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
              {isSubmitting ? "Saving…" : "Save changes"}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  )
}
