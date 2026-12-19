import { revalidateLogic, useForm } from "@tanstack/react-form"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "#/components/ui/field"
import { Switch } from "#/components/ui/switch"
import { Textarea } from "#/components/ui/textarea"
import { setUserActive } from "./active.fn"
import { ActiveSchema, REASON_MAX, type ActiveInput } from "./schemas/active"
import { isInactive } from "./user-status"

type ActiveUser = {
  id: string
  name: string
  banned: boolean | null
  banExpires: Date | null
  banReason: string | null
}

function ActiveForm({ user, onDone }: { user: ActiveUser; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)
  const wasInactive = isInactive(user)

  const initial: ActiveInput = { active: !wasInactive, reason: user.banReason ?? "" }

  const form = useForm({
    defaultValues: initial,
    validationLogic: revalidateLogic({ mode: "submit", modeAfterSubmission: "change" }),
    validators: { onDynamic: ActiveSchema },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const result = await setUserActive({ data: { userId: user.id, ...value } })
      if (!result.ok) {
        setServerError(result.error)
        return
      }
      // Refresh this user's page and the users list.
      await queryClient.invalidateQueries({ queryKey: ["admin"] })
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
        <form.Field name="active">
          {(field) => (
            <Field orientation="horizontal">
              <Switch
                id={field.name}
                checked={field.state.value}
                onCheckedChange={field.handleChange}
              />
              <FieldLabel htmlFor={field.name}>Active</FieldLabel>
            </Field>
          )}
        </form.Field>

        <form.Subscribe selector={(state) => state.values.active}>
          {(active) =>
            active ? (
              <p className="text-sm text-muted-foreground">
                {wasInactive
                  ? `${user.name} will be able to sign in again straight away. The sessions that were ended when they were made inactive are not restored.`
                  : `${user.name} is active and can sign in.`}
              </p>
            ) : (
              <form.Field name="reason">
                {(field) => {
                  const invalid = field.state.meta.isTouched && !field.state.meta.isValid
                  return (
                    <Field data-invalid={invalid}>
                      <FieldLabel htmlFor={field.name}>Reason</FieldLabel>
                      <Textarea
                        id={field.name}
                        name={field.name}
                        rows={3}
                        maxLength={REASON_MAX}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) => field.handleChange(event.target.value)}
                        aria-invalid={invalid}
                      />
                      {invalid ? (
                        <FieldError errors={field.state.meta.errors} />
                      ) : (
                        <FieldDescription>
                          Only admins see this. Making {user.name} inactive signs them out
                          everywhere straight away, and they cannot sign in until an admin makes
                          them active again.
                        </FieldDescription>
                      )}
                    </Field>
                  )
                }}
              </form.Field>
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
              {isSubmitting ? "Saving…" : "Save"}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  )
}

/**
 * Sets whether a user is active, with a reason when they are not. Controlled, so it can be
 * opened from the users table's row menu and from the user's page.
 */
export function ActiveDialog({
  user,
  open,
  onOpenChange,
}: {
  user: ActiveUser
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Active status of {user.name}</DialogTitle>
          <DialogDescription>
            Inactive users cannot sign in. Switch Active off and say why, or on to let them back in.
          </DialogDescription>
        </DialogHeader>
        {/* Content unmounts when the dialog closes, so the form starts fresh each time. */}
        <ActiveForm user={user} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
