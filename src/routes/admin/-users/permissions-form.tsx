import { useForm } from "@tanstack/react-form"
import { useQueryClient } from "@tanstack/react-query"
import { EraserIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "#/components/ui/button"
import { DialogClose, DialogFooter } from "#/components/ui/dialog"
import { FieldError, FieldGroup, FieldLegend, FieldSet } from "#/components/ui/field"
import { appTextClass } from "./app-colours"
import { setUserPermissions } from "./permissions.fn"
import {
  levelLabel,
  PERMISSION_APPS,
  toggleLevel,
  type PermissionsInput,
} from "./schemas/permissions"

type Levels = Record<(typeof PERMISSION_APPS)[number]["key"], readonly string[]>

export function PermissionsForm({
  userId,
  current,
  onDone,
}: {
  userId: string
  current: Levels
  onDone: () => void
}) {
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm({
    defaultValues: {
      people: [...current.people],
      serving: [...current.serving],
      groups: [...current.groups],
      shepherding: [...current.shepherding],
      calendar: [...current.calendar],
    } as PermissionsInput,
    onSubmit: async ({ value }) => {
      setServerError(null)
      const result = await setUserPermissions({ data: { userId, ...value } })
      if (!result.ok) {
        setServerError(result.error)
        return
      }
      // Refresh this user's page, and anything else cached for the admin screens.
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
        {PERMISSION_APPS.map((app) => (
          <form.Field key={app.key} name={app.key}>
            {(field) => (
              <div>
                <FieldSet className="min-w-0">
                  <FieldLegend
                    variant="label"
                    className={`text-lg font-semibold ${appTextClass(app.label)}`}
                  >
                    {app.label}
                  </FieldLegend>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="shrink-0"
                      aria-label={`Clear ${app.label} permissions`}
                      title={`Clear ${app.label} permissions`}
                      disabled={field.state.value.length === 0}
                      onClick={() => field.handleChange([] as never)}
                    >
                      <EraserIcon />
                    </Button>
                    {app.levels.map((level) => {
                      const selected = field.state.value as readonly string[]
                      const id = `${app.key}-${level}`
                      return (
                        <label key={level} htmlFor={id} className="flex items-center gap-2 text-sm">
                          <input
                            id={id}
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={selected.includes(level)}
                            onChange={(event) =>
                              field.handleChange(
                                toggleLevel(
                                  app.levels,
                                  selected,
                                  level,
                                  event.target.checked,
                                ) as never,
                              )
                            }
                          />
                          {levelLabel(level)}
                        </label>
                      )
                    })}
                  </div>
                </FieldSet>
              </div>
            )}
          </form.Field>
        ))}
      </FieldGroup>
      <p className="text-sm text-muted-foreground">
        Leave every box empty for no access to that application.
      </p>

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
