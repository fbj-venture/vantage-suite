import { revalidateLogic, useForm, useStore, type AnyFormApi } from "@tanstack/react-form"
import { SaveIcon, Undo2Icon } from "lucide-react"
import { useEffect, type ReactNode } from "react"
import { toast } from "sonner"

import { Button } from "#/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "#/components/ui/field"
import { Switch } from "#/components/ui/switch"
import { Textarea } from "#/components/ui/textarea"
import {
  DatesSchema,
  GENDERS,
  MARITAL_STATUSES,
  NamesSchema,
  PersonalSchema,
  type DatesInput,
  type NamesInput,
  type PersonalInput,
} from "#/lib/person-edit"
import { ageText, capitalise, yearsMarriedText } from "#/lib/person-format"
import type { PersonDetails } from "./person-details.fn"
import { useEditControls } from "./person-edit-controls"
import { MONTH_OPTIONS, SelectField, TextInputField } from "./person-edit-fields"
import { updatePersonDates, updatePersonNames, updatePersonPersonal } from "./person-edit.fn"

/** A typed whole number from 1 to `max`, or null while the box holds anything else. */
const inRange = (text: string, max: number) => {
  const value = /^\d{1,2}$/.test(text.trim()) ? Number(text) : null
  return value !== null && value >= 1 && value <= max ? value : null
}

const options = (values: readonly string[]) =>
  values.map((value) => ({ value, label: capitalise(value) ?? value }))

// Each of the Names, Dates and Personal tabs is a form of its own: it checks, saves and undoes
// only its own fields, and the server function it calls changes only those fields. What a form
// starts with is what is stored, as the text the boxes hold.

const namesFrom = (person: PersonDetails): NamesInput => ({
  prefix: person.prefix ?? "",
  firstName: person.firstName ?? "",
  nickname: person.nickname ?? "",
  middleName: person.middleName ?? "",
  lastName: person.lastName ?? "",
})

const datesFrom = (person: PersonDetails): DatesInput => ({
  birthYear: person.birthYear?.toString() ?? "",
  birthMonth: person.birthMonth?.toString() ?? "",
  birthDay: person.birthDay?.toString() ?? "",
  maritalStatus: person.maritalStatus ?? "",
  anniversary: person.anniversary ?? "",
})

const personalFrom = (person: PersonDetails): PersonalInput => ({
  gender: person.gender ?? "",
  isChild: person.isChild,
  isActive: person.isActive,
  isAttendee: person.isAttendee,
  medicalNotes: person.medicalNotes ?? "",
})

/** Checks on Save first, and then as the user fixes things. */
const validation = revalidateLogic({ mode: "submit", modeAfterSubmission: "change" })

/** Tells the dialog whether a form has unsaved changes. */
function useReportDirty(form: AnyFormApi, onDirtyChange: (dirty: boolean) => void) {
  const dirty = useStore(form.store, (state) => state.isDirty)
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])
}

type FormOptions = {
  person: PersonDetails
  /** Runs after the change is stored, to reload what the dialog shows. */
  onSaved: () => Promise<void>
  onDirtyChange: (dirty: boolean) => void
}

export function useNamesForm({ person, onSaved, onDirtyChange }: FormOptions) {
  const form = useForm({
    defaultValues: namesFrom(person),
    validationLogic: validation,
    validators: { onDynamic: NamesSchema },
    onSubmit: async ({ value, formApi }) => {
      try {
        await updatePersonNames({ data: { personId: person.id, values: value } })
        formApi.reset(value)
        toast.success("Names saved")
        await onSaved()
      } catch {
        toast.error("The names could not be saved. Please try again.")
      }
    },
  })
  useReportDirty(form, onDirtyChange)
  return form
}

export function useDatesForm({ person, onSaved, onDirtyChange }: FormOptions) {
  const form = useForm({
    defaultValues: datesFrom(person),
    validationLogic: validation,
    validators: { onDynamic: DatesSchema },
    onSubmit: async ({ value, formApi }) => {
      try {
        await updatePersonDates({ data: { personId: person.id, values: value } })
        formApi.reset(value)
        toast.success("Dates saved")
        await onSaved()
      } catch {
        toast.error("The dates could not be saved. Please try again.")
      }
    },
  })
  useReportDirty(form, onDirtyChange)
  return form
}

export function usePersonalForm({ person, onSaved, onDirtyChange }: FormOptions) {
  const form = useForm({
    defaultValues: personalFrom(person),
    validationLogic: validation,
    validators: { onDynamic: PersonalSchema },
    onSubmit: async ({ value, formApi }) => {
      try {
        const { account } = await updatePersonPersonal({
          data: { personId: person.id, values: value },
        })
        formApi.reset(value)
        toast.success("Personal details saved")
        if (account === "ban") toast.info("Their account was also banned.")
        if (account === "own-account") {
          toast.warning("This is your own account, so it was not banned.")
        }
        if (account === "last-admin") {
          toast.warning("Their account was not banned: they are the only active admin.")
        }
        await onSaved()
      } catch {
        toast.error("The personal details could not be saved. Please try again.")
      }
    },
  })
  useReportDirty(form, onDirtyChange)
  return form
}

export type NamesForm = ReturnType<typeof useNamesForm>
export type DatesForm = ReturnType<typeof useDatesForm>
export type PersonalForm = ReturnType<typeof usePersonalForm>

/** The dot on a tab that has changes not yet saved (plain) or a mistake to fix (red). */
export function useTabMark(form: AnyFormApi) {
  const dirty = useStore(form.store, (state) => state.isDirty)
  const mistaken = useStore(form.store, (state) => state.submissionAttempts > 0 && !state.isValid)
  if (mistaken) {
    return (
      <span role="img" aria-label="has a mistake" className="text-destructive">
        {" "}
        •
      </span>
    )
  }
  return dirty ? (
    <span role="img" aria-label="unsaved changes">
      {" "}
      •
    </span>
  ) : null
}

/** The form element, with the Save and Undo buttons that act on this form only. */
export function SectionShell({ form, children }: { form: AnyFormApi; children: ReactNode }) {
  const dirty = useStore(form.store, (state) => state.isDirty)
  const submitting = useStore(form.store, (state) => state.isSubmitting)
  const { requestClose } = useEditControls()
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    >
      <FieldGroup>
        {children}
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="mr-auto" onClick={requestClose}>
            Close
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!dirty || submitting}
            onClick={() => form.reset()}
          >
            <Undo2Icon />
            Undo
          </Button>
          <Button type="submit" disabled={!dirty || submitting}>
            <SaveIcon />
            {submitting ? "Saving…" : "Save"}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}

/** The Names tab: prefix, first, middle and last name, and nickname. */
export function NamesFields({ form }: { form: NamesForm }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <form.Field name="prefix">
        {(field) => <TextInputField field={field} label="Prefix" placeholder="Mr, Dr…" />}
      </form.Field>
      <form.Field name="nickname">
        {(field) => <TextInputField field={field} label="Nickname" />}
      </form.Field>
      <form.Field name="firstName">
        {(field) => <TextInputField field={field} label="First name" />}
      </form.Field>
      <form.Field name="middleName">
        {(field) => <TextInputField field={field} label="Middle name" />}
      </form.Field>
      <form.Field name="lastName">
        {(field) => <TextInputField field={field} label="Last name" className="sm:col-span-2" />}
      </form.Field>
    </div>
  )
}

/**
 * The Dates tab: birthdate (the year is optional), marital status and anniversary. An anniversary
 * goes with being married, so choosing any other status clears it, and its box is switched off
 * until "Married" is chosen.
 */
export function DatesFields({ form }: { form: DatesForm }) {
  return (
    <>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Birthdate</legend>
        <div className="grid grid-cols-[5rem_1fr_6rem] gap-3">
          <form.Field name="birthDay">
            {(field) => <TextInputField field={field} label="Day" inputMode="numeric" />}
          </form.Field>
          <form.Field name="birthMonth">
            {(field) => <SelectField field={field} label="Month" options={MONTH_OPTIONS} />}
          </form.Field>
          <form.Field name="birthYear">
            {(field) => (
              <TextInputField
                field={field}
                label="Year"
                inputMode="numeric"
                placeholder="Optional"
              />
            )}
          </form.Field>
        </div>
        {/* Worked out from what is typed, so it follows the boxes. Only with a full birth year. */}
        <form.Subscribe
          selector={(state) =>
            ageText({
              birthYear: /^\d{4}$/.test(state.values.birthYear.trim())
                ? Number(state.values.birthYear)
                : null,
              birthMonth: inRange(state.values.birthMonth, 12),
              birthDay: inRange(state.values.birthDay, 31),
            })
          }
        >
          {(age) => age && <p className="text-sm text-muted-foreground">{age}</p>}
        </form.Subscribe>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <form.Field name="maritalStatus">
          {(field) => (
            <SelectField
              field={field}
              label="Marital status"
              options={options(MARITAL_STATUSES)}
              onValueChange={(status) => {
                if (status !== "married") form.setFieldValue("anniversary", "")
              }}
            />
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.values.maritalStatus === "married"}>
          {(married) => (
            <div className="flex flex-col gap-2">
              <form.Field name="anniversary">
                {(field) => (
                  <TextInputField
                    field={field}
                    label="Anniversary"
                    placeholder={married ? "YYYY-MM-DD" : "Only when married"}
                    disabled={!married}
                  />
                )}
              </form.Field>
              <form.Subscribe
                selector={(state) => {
                  const value = state.values.anniversary.trim()
                  const parts = /^\d{4}-(\d{2})-(\d{2})$/.exec(value)
                  const real =
                    parts && inRange(parts[1]!, 12) !== null && inRange(parts[2]!, 31) !== null
                  return real ? yearsMarriedText(value) : null
                }}
              >
                {(years) => years && <p className="text-sm text-muted-foreground">{years}</p>}
              </form.Subscribe>
            </div>
          )}
        </form.Subscribe>
      </div>
    </>
  )
}

/** The Personal tab: gender, the Active, Attendee and Child switches, and medical notes. */
export function PersonalFields({
  form,
  canEditMedicalNotes,
}: {
  form: PersonalForm
  canEditMedicalNotes: boolean
}) {
  return (
    <>
      <form.Field name="gender">
        {(field) => (
          <SelectField
            field={field}
            label="Gender"
            options={options(GENDERS)}
            className="sm:max-w-xs"
          />
        )}
      </form.Field>

      <div className="flex flex-wrap gap-x-8 gap-y-3">
        {(
          [
            ["isActive", "Active"],
            ["isAttendee", "Attendee"],
            ["isChild", "Child"],
          ] as const
        ).map(([name, label]) => (
          <form.Field key={name} name={name}>
            {(field) => (
              <form.Subscribe selector={(state) => state.values.isActive}>
                {(isActive) => (
                  <div className="flex items-center gap-2">
                    <Switch
                      id={field.name}
                      checked={field.state.value}
                      // Someone inactive cannot be an attendee.
                      disabled={name === "isAttendee" && !isActive}
                      onCheckedChange={(checked) => {
                        field.handleChange(checked)
                        if (name === "isActive" && !checked) {
                          form.setFieldValue("isAttendee", false)
                        }
                      }}
                    />
                    <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
                  </div>
                )}
              </form.Subscribe>
            )}
          </form.Field>
        ))}
      </div>

      {canEditMedicalNotes && (
        <form.Field name="medicalNotes">
          {(field) => (
            <Field data-invalid={field.state.meta.isTouched && !field.state.meta.isValid}>
              <FieldLabel htmlFor={field.name}>Medical notes</FieldLabel>
              <Textarea
                id={field.name}
                rows={4}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </Field>
          )}
        </form.Field>
      )}
    </>
  )
}
