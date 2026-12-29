import { revalidateLogic, useForm, useStore } from "@tanstack/react-form"
import { useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import { UserPlusIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "#/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "#/components/ui/dialog"
import { FieldGroup } from "#/components/ui/field"
import { formatBirthdate, shortName } from "#/lib/person-format"
import { AddPersonSchema, type AddPersonInput } from "#/lib/person-edit"
import { TextInputField } from "../-components/person-edit-fields"
import { createPerson, findPeopleWithName } from "../-components/person-create.fn"

type Match = Awaited<ReturnType<typeof findPeopleWithName>>[number]

const empty: AddPersonInput = {
  firstName: "",
  nickname: "",
  lastName: "",
  phone: "",
  email: "",
}

/**
 * The "Add person" button and its small dialog, for people who may edit people (the caller decides
 * whether to show it). It asks only for the names the database needs (at least a first name,
 * nickname or last name); the rest is filled in on the person's edit page, which opens as soon as
 * they are added. If someone with the same name already exists the user is warned first and can
 * open that person or add the new one anyway.
 */
export function AddPersonDialog() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  // People with the same name, shown as a warning before anything is added.
  const [matches, setMatches] = useState<Match[] | null>(null)
  const [adding, setAdding] = useState(false)

  const reset = () => {
    form.reset()
    setMatches(null)
  }

  async function add(values: AddPersonInput) {
    setAdding(true)
    try {
      const { id } = await createPerson({ data: values })
      await queryClient.invalidateQueries({ queryKey: ["people"] })
      toast.success("Person added. Now fill in their details.")
      setOpen(false)
      reset()
      await navigate({
        to: "/people/$personId/edit",
        params: { personId: id },
        search: { from: "dashboard" },
      })
    } catch {
      toast.error("The person could not be added. Please try again.")
    } finally {
      setAdding(false)
    }
  }

  const form = useForm({
    defaultValues: empty,
    // Checks on Add first, and then as the user fixes things.
    validationLogic: revalidateLogic({ mode: "submit", modeAfterSubmission: "change" }),
    validators: { onDynamic: AddPersonSchema },
    onSubmit: async ({ value }) => {
      try {
        const found = await findPeopleWithName({ data: value })
        if (found.length > 0) {
          setMatches(found)
          return
        }
      } catch {
        toast.error("The person could not be added. Please try again.")
        return
      }
      await add(value)
    },
  })
  const submitting = useStore(form.store, (state) => state.isSubmitting)
  const busy = submitting || adding

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return
        setOpen(next)
        if (!next) reset()
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <UserPlusIcon className="text-primary" />
          Add person
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlusIcon className="size-5 shrink-0 text-primary" />
            Add person
          </DialogTitle>
          <DialogDescription>
            Enter at least a first name, nickname or last name. The phone number and email are
            optional; if you give them they become the person's defaults. You can add the rest on
            the next page.
          </DialogDescription>
        </DialogHeader>

        {matches ? (
          <div className="flex flex-col gap-4">
            <p role="alert" className="text-sm">
              Someone with this name is already in People. Is it the same person?
            </p>
            <ul className="flex flex-col divide-y rounded-md border text-sm">
              {matches.map((match) => (
                <li key={match.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0 truncate">
                    {match.name}
                    {!match.isActive && <span className="text-muted-foreground"> · inactive</span>}
                    {formatBirthdate(match) && (
                      <span className="text-muted-foreground"> · {formatBirthdate(match)}</span>
                    )}
                  </span>
                  <Link
                    to="/people/$personId"
                    params={{ personId: match.id }}
                    search={{ from: "dashboard" }}
                  >
                    Open
                  </Link>
                </li>
              ))}
            </ul>
            <DialogFooter className="sm:justify-between">
              <Button variant="outline" disabled={busy} onClick={() => setMatches(null)}>
                Back
              </Button>
              <Button disabled={busy} onClick={() => void add(form.state.values)}>
                {adding ? "Adding…" : `Add ${shortName(form.state.values)} anyway`}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              void form.handleSubmit()
            }}
          >
            <FieldGroup>
              <form.Field name="firstName">
                {(field) => <TextInputField field={field} label="First name" />}
              </form.Field>
              <form.Field name="nickname">
                {(field) => <TextInputField field={field} label="Nickname" />}
              </form.Field>
              <form.Field name="lastName">
                {(field) => <TextInputField field={field} label="Last name" />}
              </form.Field>
              <form.Field name="phone">
                {(field) => (
                  <TextInputField
                    field={field}
                    label="Phone number"
                    inputMode="tel"
                    placeholder="082 393 8947 or +27 82 393 8947"
                  />
                )}
              </form.Field>
              <form.Field name="email">
                {(field) => (
                  <TextInputField field={field} label="Email address" inputMode="email" />
                )}
              </form.Field>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setOpen(false)
                    reset()
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy ? "Adding…" : "Add person"}
                </Button>
              </DialogFooter>
            </FieldGroup>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
