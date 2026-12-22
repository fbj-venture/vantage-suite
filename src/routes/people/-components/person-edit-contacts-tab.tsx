import { PlusIcon, SaveIcon, Trash2Icon, Undo2Icon } from "lucide-react"
import { useEffect, useState, type ReactNode } from "react"
import * as v from "valibot"
import { toast } from "sonner"

import { Button } from "#/components/ui/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "#/components/ui/combobox"
import { Input } from "#/components/ui/input"
import { ContactsSchema, type ContactsInput } from "#/lib/person-edit"
import { formatPhoneNumber } from "#/lib/phone-format"
import type { PersonDetails } from "./person-details.fn"
import { useEditControls, useRegisterSaver } from "./person-edit-controls"
import { saveContacts } from "./person-edit.fn"

// Each of the Phones, Emails and Addresses tabs saves only itself: it sends just its own rows, and
// the server changes only that kind of contact. Rows carry a `key` for React that is not saved:
// the stored id, or a made-up one for a new row.
type PhoneRow = ContactsInput["phones"] extends (infer R)[] | undefined
  ? R & { key: string }
  : never
type EmailRow = ContactsInput["emails"] extends (infer R)[] | undefined
  ? R & { key: string }
  : never
type AddressRow = ContactsInput["addresses"] extends (infer R)[] | undefined
  ? R & { key: string }
  : never

let newRowCount = 0
const newKey = () => `new-${++newRowCount}`

const LABEL_SUGGESTIONS = ["mobile", "home", "work", "other"]

/**
 * A label box that offers the usual labels (and any this person already uses) but also takes
 * whatever is typed, so a new label can be made up on the spot. The text is the label as it is
 * typed; there is no separate "add" step.
 */
function LabelCombobox({
  value,
  onChange,
  used,
  invalid,
}: {
  value: string
  onChange: (label: string) => void
  /** Labels already on this tab's rows, offered along with the usual ones. */
  used: readonly string[]
  invalid: boolean
}) {
  const items = [...new Set([...LABEL_SUGGESTIONS, ...used.map((label) => label.trim())])].filter(
    Boolean,
  )
  return (
    <Combobox
      items={items}
      // Every label stays listed whatever has been typed.
      autoComplete="none"
      value={items.includes(value) ? value : null}
      onValueChange={(label) => {
        if (label) onChange(label)
      }}
      inputValue={value}
      onInputValueChange={(text, details) => {
        // Only typing changes the label; the box's own resets (on close, say) are ignored.
        if (details.reason === "input-change") onChange(text)
      }}
    >
      <ComboboxInput
        aria-label="Label"
        placeholder="Label"
        className="w-full sm:w-36"
        aria-invalid={invalid}
      />
      <ComboboxContent>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

const withoutKeys = <T extends { key: string }>(rows: readonly T[]) =>
  rows.map(({ key: _key, ...rest }) => rest)

/** Marks one row as the main one of its list, and none of the others. */
const markMain = <T extends { key: string; main: boolean }>(rows: T[], key: string) =>
  rows.map((row) => ({ ...row, main: row.key === key }))

/** Removes a row; if it was the main one, the first that is left becomes main. */
const removeMainRow = <T extends { key: string; main: boolean }>(rows: T[], key: string) => {
  const left = rows.filter((row) => row.key !== key)
  return left.length && !left.some((row) => row.main)
    ? left.map((row, index) => ({ ...row, main: index === 0 }))
    : left
}

type TabOptions = {
  person: PersonDetails
  /** Whether the user may remove rows that are already stored (it needs full access to People). */
  canDelete: boolean
  onSaved: () => Promise<void>
  onDirtyChange: (dirty: boolean) => void
}

/**
 * The state and behaviour every contact tab shares: the rows being edited, the messages from the
 * same rules the server applies (shown once the user has tried to save), whether anything changed,
 * and Save and Undo. `start` is the rows as first stored, kept as they were when the tab opened,
 * so a refresh of the person after another tab saves does not make unsaved edits look unchanged.
 */
function useContactSection<R extends { key: string }>(
  section: "phones" | "emails" | "addresses",
  noun: string,
  initial: () => R[],
  { person, onSaved, onDirtyChange }: TabOptions,
) {
  const [start] = useState(initial)
  const [rows, setRows] = useState(start)
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)

  const dirty = JSON.stringify(withoutKeys(rows)) !== JSON.stringify(withoutKeys(start))
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  // Messages by where they belong ("phones.0.number").
  const contacts = { [section]: withoutKeys(rows) } as ContactsInput
  const result = v.safeParse(ContactsSchema, contacts)
  const errors = new Map<string, string>()
  if (!result.success) {
    for (const issue of result.issues) {
      const path = v.getDotPath(issue) ?? ""
      if (!errors.has(path)) errors.set(path, issue.message)
    }
  }
  const error = (path: string) => (showErrors ? errors.get(path) : undefined)

  /** Saves this tab; true when it is stored (or there was nothing to save). */
  async function save(): Promise<boolean> {
    if (!dirty) return true
    if (!result.success) {
      setShowErrors(true)
      toast.error("Please fix the highlighted fields.")
      return false
    }
    setSaving(true)
    try {
      await saveContacts({ data: { personId: person.id, contacts } })
      toast.success(`${noun} saved`)
      setShowErrors(false)
      await onSaved()
      return true
    } catch {
      toast.error(`The ${noun.toLowerCase()} could not be saved. Please try again.`)
      return false
    } finally {
      setSaving(false)
    }
  }

  function undo() {
    setRows(start)
    setShowErrors(false)
  }

  useRegisterSaver(section, save)

  return { rows, setRows, dirty, saving, error, save, undo }
}

function RemoveButton({
  row,
  canDelete,
  onRemove,
}: {
  row: { id?: string | null }
  canDelete: boolean
  onRemove: () => void
}) {
  const blocked = Boolean(row.id) && !canDelete
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Remove"
      title={blocked ? "Removing saved contact details needs full access to People" : "Remove"}
      disabled={blocked}
      onClick={onRemove}
    >
      <Trash2Icon />
    </Button>
  )
}

/** The tab's title row with its Add button, the rows, any message about the list, and Save and Undo. */
function SectionFrame({
  addLabel,
  onAdd,
  empty,
  listError,
  dirty,
  saving,
  onSave,
  onUndo,
  children,
}: {
  addLabel: string
  onAdd: () => void
  empty: boolean
  listError?: string
  dirty: boolean
  saving: boolean
  onSave: () => void
  onUndo: () => void
  children: ReactNode
}) {
  const { requestClose } = useEditControls()
  return (
    <div className="flex flex-col gap-3">
      <datalist id="contact-labels">
        {LABEL_SUGGESTIONS.map((label) => (
          <option key={label} value={label} />
        ))}
      </datalist>
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={onAdd}>
          <PlusIcon /> {addLabel}
        </Button>
      </div>
      {empty && <p className="text-sm text-muted-foreground">None</p>}
      {children}
      {listError && (
        <p role="alert" className="text-sm text-destructive">
          {listError}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="mr-auto" onClick={requestClose}>
          Close
        </Button>
        <Button type="button" variant="outline" disabled={!dirty || saving} onClick={onUndo}>
          <Undo2Icon />
          Undo
        </Button>
        <Button type="button" disabled={!dirty || saving} onClick={onSave}>
          <SaveIcon />
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  )
}

/**
 * A label, a value, the main marker and the remove button, with room for an error under it. On a
 * wide screen they share one line; on a phone each row is a small card with the label, then the
 * value at full width, then the default marker and remove button, so nothing is squashed.
 */
function Row({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:flex-wrap sm:items-center sm:rounded-none sm:border-0 sm:p-0">
      {children}
    </div>
  )
}

/** The default marker and remove button: side by side under the value on a phone, inline on a wide screen. */
function RowActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-2 sm:contents">{children}</div>
}

function RowError({ children }: { children?: string }) {
  return children ? (
    <p role="alert" className="basis-full text-sm text-destructive">
      {children}
    </p>
  ) : null
}

function MainRadio({
  name,
  checked,
  onChange,
}: {
  name: string
  checked: boolean
  onChange: () => void
}) {
  return (
    <label className="flex items-center gap-1 text-xs text-muted-foreground">
      <input type="radio" name={name} checked={checked} onChange={onChange} />
      Default
    </label>
  )
}

/** The Phones tab. One number is marked as the main one (it becomes the person's default phone). */
export function PersonEditPhonesTab(options: TabOptions) {
  const { person, canDelete } = options
  const { rows, setRows, dirty, saving, error, save, undo } = useContactSection<PhoneRow>(
    "phones",
    "Phone numbers",
    () => {
      const phones = person.phones.map((row) => ({
        key: row.id,
        id: row.id,
        label: row.label,
        // Shown formatted ("+27 82 393 8947"); saved as E.164 by the server.
        number: formatPhoneNumber(row.number),
        main: row.number === person.phone,
      }))
      // A person with numbers always has a main one, even if the stored copy matches none.
      if (phones.length && !phones.some((row) => row.main)) phones[0]!.main = true
      return phones
    },
    options,
  )
  const change = (key: string, patch: Partial<PhoneRow>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  return (
    <SectionFrame
      addLabel="Add phone number"
      onAdd={() =>
        setRows((all) => [
          ...all,
          { key: newKey(), id: null, label: "mobile", number: "", main: all.length === 0 },
        ])
      }
      empty={rows.length === 0}
      listError={error("phones")}
      dirty={dirty}
      saving={saving}
      onSave={() => void save()}
      onUndo={undo}
    >
      {rows.map((row, index) => (
        <Row key={row.key}>
          <LabelCombobox
            value={row.label}
            used={rows.map((r) => r.label)}
            invalid={Boolean(error(`phones.${index}.label`))}
            onChange={(label) => change(row.key, { label })}
          />
          <Input
            aria-label="Phone number"
            inputMode="tel"
            className="w-full min-w-0 sm:w-auto sm:flex-1"
            placeholder="082 393 8947 or +27 82 393 8947"
            value={row.number}
            aria-invalid={Boolean(error(`phones.${index}.number`))}
            onChange={(event) => change(row.key, { number: event.target.value })}
            // Tidy the spacing once the user is done typing, not on every key (that moves the cursor).
            onBlur={() => change(row.key, { number: formatPhoneNumber(row.number) })}
          />
          <RowActions>
            <MainRadio
              name="main-phone"
              checked={row.main}
              onChange={() => setRows((all) => markMain(all, row.key))}
            />
            <RemoveButton
              row={row}
              canDelete={canDelete}
              onRemove={() => setRows((all) => removeMainRow(all, row.key))}
            />
          </RowActions>
          <RowError>{error(`phones.${index}.label`) ?? error(`phones.${index}.number`)}</RowError>
        </Row>
      ))}
    </SectionFrame>
  )
}

/** The Emails tab. One address is marked as the main one (it becomes the person's default email). */
export function PersonEditEmailsTab(options: TabOptions) {
  const { person, canDelete } = options
  const { rows, setRows, dirty, saving, error, save, undo } = useContactSection<EmailRow>(
    "emails",
    "Email addresses",
    () => {
      const emails = person.emails.map((row) => ({
        key: row.id,
        id: row.id,
        label: row.label,
        address: row.address,
        main: row.address === person.email,
      }))
      if (emails.length && !emails.some((row) => row.main)) emails[0]!.main = true
      return emails
    },
    options,
  )
  const change = (key: string, patch: Partial<EmailRow>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  return (
    <SectionFrame
      addLabel="Add email address"
      onAdd={() =>
        setRows((all) => [
          ...all,
          { key: newKey(), id: null, label: "home", address: "", main: all.length === 0 },
        ])
      }
      empty={rows.length === 0}
      listError={error("emails")}
      dirty={dirty}
      saving={saving}
      onSave={() => void save()}
      onUndo={undo}
    >
      {rows.map((row, index) => (
        <Row key={row.key}>
          <LabelCombobox
            value={row.label}
            used={rows.map((r) => r.label)}
            invalid={Boolean(error(`emails.${index}.label`))}
            onChange={(label) => change(row.key, { label })}
          />
          <Input
            aria-label="Email address"
            type="email"
            className="w-full min-w-0 sm:w-auto sm:flex-1"
            value={row.address}
            aria-invalid={Boolean(error(`emails.${index}.address`))}
            onChange={(event) => change(row.key, { address: event.target.value })}
          />
          <RowActions>
            <MainRadio
              name="main-email"
              checked={row.main}
              onChange={() => setRows((all) => markMain(all, row.key))}
            />
            <RemoveButton
              row={row}
              canDelete={canDelete}
              onRemove={() => setRows((all) => removeMainRow(all, row.key))}
            />
          </RowActions>
          <RowError>{error(`emails.${index}.label`) ?? error(`emails.${index}.address`)}</RowError>
        </Row>
      ))}
    </SectionFrame>
  )
}

/** The Addresses tab. */
export function PersonEditAddressesTab(options: TabOptions) {
  const { person, canDelete } = options
  const { rows, setRows, dirty, saving, error, save, undo } = useContactSection<AddressRow>(
    "addresses",
    "Addresses",
    () =>
      person.addresses.map((row) => ({
        key: row.id,
        id: row.id,
        label: row.label,
        address1: row.address1 ?? "",
        address2: row.address2 ?? "",
        address3: row.address3 ?? "",
        city: row.city ?? "",
        province: row.province ?? "",
        postalCode: row.postalCode ?? "",
        countryCode: row.countryCode ?? "",
      })),
    options,
  )

  return (
    <SectionFrame
      addLabel="Add address"
      onAdd={() =>
        setRows((all) => [
          ...all,
          {
            key: newKey(),
            id: null,
            label: "home",
            address1: "",
            address2: "",
            address3: "",
            city: "",
            province: "",
            postalCode: "",
            countryCode: "ZA",
          },
        ])
      }
      empty={rows.length === 0}
      listError={error("addresses")}
      dirty={dirty}
      saving={saving}
      onSave={() => void save()}
      onUndo={undo}
    >
      {rows.map((row, index) => {
        const set = (patch: Partial<AddressRow>) =>
          setRows((all) => all.map((r) => (r.key === row.key ? { ...r, ...patch } : r)))
        const box = (
          field: "address1" | "address2" | "address3" | "city" | "province" | "postalCode",
          label: string,
        ) => (
          <Input
            aria-label={label}
            placeholder={label}
            value={row[field] ?? ""}
            aria-invalid={Boolean(error(`addresses.${index}.${field}`))}
            onChange={(event) => set({ [field]: event.target.value })}
          />
        )
        return (
          <div key={row.key} className="flex flex-col gap-2 rounded-md border p-3">
            <div className="flex items-center gap-2">
              <Input
                list="contact-labels"
                aria-label="Label"
                className="w-28"
                value={row.label}
                aria-invalid={Boolean(error(`addresses.${index}.label`))}
                onChange={(event) => set({ label: event.target.value })}
              />
              <div className="ml-auto">
                <RemoveButton
                  row={row}
                  canDelete={canDelete}
                  onRemove={() => setRows((all) => all.filter((r) => r.key !== row.key))}
                />
              </div>
            </div>
            {box("address1", "Address line 1")}
            {box("address2", "Address line 2")}
            {box("address3", "Address line 3")}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {box("city", "City")}
              {box("province", "Province")}
              {box("postalCode", "Postal code")}
              <Input
                aria-label="Country code"
                placeholder="Country (ZA)"
                maxLength={2}
                value={row.countryCode ?? ""}
                aria-invalid={Boolean(error(`addresses.${index}.countryCode`))}
                onChange={(event) => set({ countryCode: event.target.value })}
              />
            </div>
            <RowError>
              {error(`addresses.${index}.label`) ??
                error(`addresses.${index}.address1`) ??
                error(`addresses.${index}.countryCode`)}
            </RowError>
          </div>
        )
      })}
    </SectionFrame>
  )
}
