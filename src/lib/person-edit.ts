import * as v from "valibot"

/**
 * Validation for editing a person, shared by the edit dialog (to show messages as the user types)
 * and the server functions (which check again, because a server function is a public endpoint).
 * Form values are strings, so these take strings and turn them into what the database stores:
 * empty text becomes null, numbers become numbers, phone numbers become E.164, emails lower case.
 */

const NAME_MAX = 60
const LABEL_MAX = 40
const LINE_MAX = 120
const NOTES_MAX = 5000
export const CONTACTS_MAX = 20
const FIRST_BIRTH_YEAR = 1900

/** Trimmed text; empty becomes null. */
const optionalText = (max: number, message = `At most ${max} characters`) =>
  v.pipe(
    v.string(),
    v.trim(),
    v.maxLength(max, message),
    v.transform((value) => value || null),
  )

/** Trimmed text that must not be empty. */
const requiredText = (max: number, what: string) =>
  v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(`${what} is required`),
    v.maxLength(max, `At most ${max} characters`),
  )

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()

/** Digits only, no leading zeros problem: "" becomes null, otherwise a whole number. */
const optionalWhole = (what: string) =>
  v.pipe(
    v.string(),
    v.trim(),
    v.check((value) => value === "" || /^\d{1,4}$/.test(value), `${what} must be a number`),
    v.transform((value) => (value === "" ? null : Number(value))),
  )

/** Today's year, read when validating so the year limit moves on without a restart. */
const currentYear = () => new Date().getFullYear()

/**
 * Today as "YYYY-MM-DD" in the server's own time zone (not UTC, which is a day behind for the
 * first hours of a South African day). Read when validating, so it moves on without a restart.
 */
const todayIso = () => {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/**
 * A date column ("2015-06-20") from an empty string or a real calendar date that is not in the
 * future.
 */
const optionalDate = v.pipe(
  v.string(),
  v.trim(),
  v.check((value) => {
    if (value === "") return true
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
    if (!match) return false
    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
    return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
  }, "Enter a real date"),
  v.check((value) => value === "" || value <= todayIso(), "That date is in the future"),
  v.transform((value) => value || null),
)

export const GENDERS = ["male", "female"] as const
export const MARITAL_STATUSES = ["single", "married", "divorced", "widowed"] as const

const optionalPick = <const T extends readonly [string, ...string[]]>(values: T) =>
  v.pipe(
    v.union([v.literal(""), v.picklist(values)], "Choose one of the options"),
    v.transform((value) => (value === "" ? null : value)),
  )

/**
 * The Names tab: at least one of first name, nickname or last name is needed, because the
 * database refuses a person with none of them.
 */
const NamesObject = v.object({
  prefix: optionalText(NAME_MAX),
  firstName: optionalText(NAME_MAX),
  nickname: optionalText(NAME_MAX),
  middleName: optionalText(NAME_MAX),
  lastName: optionalText(NAME_MAX),
})
const hasAName = (p: {
  firstName: string | null
  lastName: string | null
  nickname: string | null
}) => Boolean(p.firstName || p.lastName || p.nickname)
const NAME_NEEDED = "Enter at least a first name, nickname or last name"
export const NamesSchema = v.pipe(
  NamesObject,
  v.forward(
    v.check((p) => hasAName(p), NAME_NEEDED),
    ["firstName"],
  ),
)
export type NamesInput = v.InferInput<typeof NamesSchema>

const matchText = (value: string | null | undefined) =>
  (value ?? "").trim().replace(/\s+/g, " ").toLowerCase()

/**
 * What decides whether two people have "the same name", for the warning when adding someone: the
 * first and last name, ignoring case and extra spaces. A person known only by a nickname is
 * matched on that instead. Used by the server's search and by the tests.
 */
export function nameMatchKey(names: {
  firstName?: string | null
  lastName?: string | null
  nickname?: string | null
}) {
  const first = matchText(names.firstName)
  const last = matchText(names.lastName)
  return first || last
    ? { first, last, nickname: null }
    : { first, last, nickname: matchText(names.nickname) }
}

/**
 * The Dates tab: the birth date (month and day together, the year optional), the marital status
 * and the anniversary. An anniversary only goes with being married: the dialog clears it when
 * another status is chosen.
 */
export const DatesSchema = v.pipe(
  v.object({
    birthYear: optionalWhole("The year"),
    birthMonth: optionalWhole("The month"),
    birthDay: optionalWhole("The day"),
    maritalStatus: optionalPick(MARITAL_STATUSES),
    anniversary: optionalDate,
  }),
  v.forward(
    v.check(
      (p) => p.birthMonth === null || (p.birthMonth >= 1 && p.birthMonth <= 12),
      "The month must be 1 to 12",
    ),
    ["birthMonth"],
  ),
  v.forward(
    v.check(
      (p) => (p.birthMonth === null) === (p.birthDay === null),
      "Enter the month and the day together",
    ),
    ["birthDay"],
  ),
  v.forward(
    v.check((p) => p.birthYear === null || p.birthMonth !== null, "Enter the month and day too"),
    ["birthYear"],
  ),
  v.forward(
    v.check(
      (p) =>
        p.birthYear === null || (p.birthYear >= FIRST_BIRTH_YEAR && p.birthYear <= currentYear()),
      `The year must be ${FIRST_BIRTH_YEAR} to ${currentYear()}`,
    ),
    ["birthYear"],
  ),
  // The year alone may not be after this year; with the month and day too, the date may not be after today.
  v.forward(
    v.check((p) => {
      if (p.birthYear === null || p.birthMonth === null || p.birthDay === null) return true
      const pad = (n: number) => String(n).padStart(2, "0")
      return (
        `${String(p.birthYear).padStart(4, "0")}-${pad(p.birthMonth)}-${pad(p.birthDay)}` <=
        todayIso()
      )
    }, "That date is in the future"),
    ["birthDay"],
  ),
  v.forward(
    v.check((p) => {
      if (p.birthMonth === null || p.birthDay === null) return true
      if (p.birthMonth < 1 || p.birthMonth > 12) return true
      // Leap year 2000 when there is no year, so 29 February is allowed without one.
      return p.birthDay >= 1 && p.birthDay <= daysInMonth(p.birthYear ?? 2000, p.birthMonth)
    }, "That day does not exist in that month"),
    ["birthDay"],
  ),
)
export type DatesInput = v.InferInput<typeof DatesSchema>

/** The Personal tab: gender, the flags and the medical notes. */
export const PersonalSchema = v.pipe(
  v.object({
    gender: optionalPick(GENDERS),
    isChild: v.boolean(),
    isActive: v.boolean(),
    isAttendee: v.boolean(),
    medicalNotes: optionalText(NOTES_MAX, `At most ${NOTES_MAX} characters`),
  }),
  // Someone inactive is never an attendee, whatever was sent.
  v.transform((values) => ({ ...values, isAttendee: values.isActive && values.isAttendee })),
)
export type PersonalInput = v.InferInput<typeof PersonalSchema>

// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------

/**
 * A phone number as E.164 ("+27823938947"), or null when it is not one. Spaces, brackets, dots and
 * dashes are ignored. "00" and "+" start an international number; a leading "0" is a South African
 * number (the church's country), which becomes +27.
 */
export function normalisePhone(raw: string) {
  const compact = raw.trim().replace(/[\s().-]/g, "")
  let international: string
  if (compact.startsWith("+")) international = compact
  else if (compact.startsWith("00")) international = `+${compact.slice(2)}`
  else if (compact.startsWith("0")) international = `+27${compact.slice(1)}`
  else return null
  return /^\+[1-9]\d{6,14}$/.test(international) ? international : null
}

const rowId = v.optional(v.nullable(v.pipe(v.string(), v.uuid())), null)

export const PhoneRowSchema = v.object({
  id: rowId,
  label: requiredText(LABEL_MAX, "A label"),
  number: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("A number is required"),
    v.check((value) => normalisePhone(value) !== null, "Enter a valid phone number"),
    v.transform((value) => normalisePhone(value) as string),
  ),
  main: v.boolean(),
})

export const EmailRowSchema = v.object({
  id: rowId,
  label: requiredText(LABEL_MAX, "A label"),
  address: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty("An email address is required"),
    v.email("Enter a valid email address"),
    v.maxLength(254),
    v.transform((value) => value.toLowerCase()),
  ),
  main: v.boolean(),
})

/**
 * A box that may be left blank (null), but is checked with the schema it is given when something is
 * typed, so the messages are the ones the contact tabs show.
 */
const blankOr = <TSchema extends v.GenericSchema<string, string>>(schema: TSchema) =>
  v.pipe(
    v.string(),
    v.trim(),
    v.rawTransform<string, string | null>(({ dataset, addIssue, NEVER }) => {
      if (dataset.value === "") return null
      const result = v.safeParse(schema, dataset.value)
      if (result.success) return result.output
      for (const issue of result.issues) addIssue({ message: issue.message })
      return NEVER
    }),
  )

/** The names that decide whether someone is already in People (see `nameMatchKey`). */
export const NameMatchSchema = v.object({
  firstName: NamesObject.entries.firstName,
  nickname: NamesObject.entries.nickname,
  lastName: NamesObject.entries.lastName,
})

/**
 * Adding a person: the first name, nickname and last name (at least one is needed) and, optionally,
 * a phone number and an email address, checked exactly as on the Phones and Emails tabs. When
 * given, they become the person's default phone and email.
 */
export const AddPersonSchema = v.pipe(
  v.object({
    firstName: NamesObject.entries.firstName,
    nickname: NamesObject.entries.nickname,
    lastName: NamesObject.entries.lastName,
    phone: blankOr(PhoneRowSchema.entries.number),
    email: blankOr(EmailRowSchema.entries.address),
  }),
  v.forward(
    v.check((p) => hasAName(p), NAME_NEEDED),
    ["firstName"],
  ),
)
export type AddPersonInput = v.InferInput<typeof AddPersonSchema>

export const AddressRowSchema = v.pipe(
  v.object({
    id: rowId,
    label: requiredText(LABEL_MAX, "A label"),
    address1: optionalText(LINE_MAX),
    address2: optionalText(LINE_MAX),
    address3: optionalText(LINE_MAX),
    city: optionalText(LINE_MAX),
    province: optionalText(LINE_MAX),
    postalCode: optionalText(20),
    countryCode: v.pipe(
      v.string(),
      v.trim(),
      v.check(
        (value) => value === "" || /^[A-Za-z]{2}$/.test(value),
        "Use a 2 letter country code",
      ),
      v.transform((value) => (value === "" ? null : value.toUpperCase())),
    ),
  }),
  v.forward(
    v.check(
      (a) =>
        Boolean(a.address1 || a.address2 || a.address3 || a.city || a.province || a.postalCode),
      "Enter at least one line of the address",
    ),
    ["address1"],
  ),
)

/**
 * The contact rows to save. Every kind is optional: a tab sends only its own, and the server
 * changes only the kinds it was given (so saving the phones leaves the emails alone).
 */
export const ContactsSchema = v.object({
  phones: v.optional(
    v.pipe(
      v.array(PhoneRowSchema),
      v.maxLength(CONTACTS_MAX),
      v.check(
        (rows) => rows.filter((row) => row.main).length <= 1,
        "Only one number can be the default",
      ),
      v.check(
        (rows) => new Set(rows.map((row) => row.number)).size === rows.length,
        "The same number is listed twice",
      ),
    ),
  ),
  emails: v.optional(
    v.pipe(
      v.array(EmailRowSchema),
      v.maxLength(CONTACTS_MAX),
      v.check(
        (rows) => rows.filter((row) => row.main).length <= 1,
        "Only one address can be the default",
      ),
      v.check(
        (rows) => new Set(rows.map((row) => row.address)).size === rows.length,
        "The same email address is listed twice",
      ),
    ),
  ),
  addresses: v.optional(v.pipe(v.array(AddressRowSchema), v.maxLength(CONTACTS_MAX))),
})
export type ContactsInput = v.InferInput<typeof ContactsSchema>
export type ContactsValues = v.InferOutput<typeof ContactsSchema>

/**
 * What saving a list of contact rows has to do, given the ids already stored for the person: rows
 * with no id are added, rows with a stored id are updated, and stored rows that were left out are
 * deleted. A row carrying an id that is not one of the person's own is an error (it could belong
 * to someone else), so a request can never touch another person's contact details.
 */
export function planContactChanges<T extends { id?: string | null }>(
  storedIds: readonly string[],
  submitted: readonly T[],
) {
  const stored = new Set(storedIds)
  const kept = new Set<string>()
  const insert: T[] = []
  const update: (T & { id: string })[] = []
  for (const row of submitted) {
    if (!row.id) insert.push(row)
    else if (stored.has(row.id) && !kept.has(row.id)) {
      kept.add(row.id)
      update.push(row as T & { id: string })
    } else throw new Error("That contact does not belong to this person")
  }
  return { insert, update, remove: storedIds.filter((id) => !kept.has(id)) }
}

/**
 * Which row is the main one: the one marked, or the first when none is marked (a person with any
 * phone numbers always has a main one). Null when there are no rows.
 */
export function mainRow<T extends { main: boolean }>(rows: readonly T[]): T | null {
  return rows.find((row) => row.main) ?? rows[0] ?? null
}

/**
 * The copies of the default phone and email that live on the person row (`person.phone` and
 * `person.email`), worked out from the rows being saved. A kind that was not sent is left out, so
 * saving the phones never touches the email copy and the other way round. The default is the row
 * marked as default, else the first; with no rows left the copy is cleared (null).
 */
export function defaultContactCopies(contacts: {
  phones?: readonly { number: string; main: boolean }[]
  emails?: readonly { address: string; main: boolean }[]
}) {
  return {
    ...(contacts.phones ? { phone: mainRow(contacts.phones)?.number ?? null } : {}),
    ...(contacts.emails ? { email: mainRow(contacts.emails)?.address ?? null } : {}),
  }
}
