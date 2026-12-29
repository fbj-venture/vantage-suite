// DRAFT: stubbed from the Planning Center export. Expect this to change until the design is settled.
// Exported from ../schema.ts, so drizzle-kit will pick it up on the next generate. No migration exists yet.
import { sql } from "drizzle-orm"
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgSchema,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

import { user } from "./auth-schema"

export const peopleSchema = pgSchema("people")

// ---------------------------------------------------------------------------
// Enums (values are the importer's normalised form of the export's labels)
// ---------------------------------------------------------------------------

export const gender = peopleSchema.enum("gender", ["male", "female"])
export const maritalStatus = peopleSchema.enum("marital_status", [
  "single",
  "married",
  "divorced",
  "widowed",
])

// Audit columns shared by every table. createdBy/updatedBy hold the NAME of the person who made the
// change, copied at the time (not a foreign key), so it survives a user being renamed or deleted.
// $onUpdate cannot know who is acting, so every update must set updatedBy explicitly.
// The importer script writes "original import"
// for both (a note for the importer, not a database default). It also sets createdAt and updatedAt from the
// export's Created At / Updated At, converted from South African time (UTC+2, no DST).
const auditColumns = {
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  createdBy: text().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  updatedBy: text().notNull(),
}

// ---------------------------------------------------------------------------
// Household: UUIDv7 key, with the Planning Center household id kept for re-imports (names are not unique in the export).
// ---------------------------------------------------------------------------

export const household = peopleSchema.table("household", {
  id: uuid()
    .primaryKey()
    .default(sql`uuidv7()`),
  // Planning Center Household ID. Null for a household made in the app (unique still allows many nulls).
  planningCenterId: integer().unique(),
  name: text().notNull(),
  // The export marks exactly one primary contact per household. No FK to person here: person
  // already references household, and a cycle makes inserts order-dependent. The importer sets
  // this after both tables are loaded. TODO: decide whether to enforce it (deferred FK).
  primaryContactId: uuid(),
  ...auditColumns,
})

// ---------------------------------------------------------------------------
// Person: UUIDv7 key, with the Planning Center id kept alongside for re-imports.
// ---------------------------------------------------------------------------

export const person = peopleSchema.table(
  "person",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    // Planning Center Person ID. Null for a person added in the app (unique still allows many nulls).
    planningCenterId: integer().unique(),

    // Name. The export's "Given Name" and "Name Suffix" columns are empty, so they are omitted.
    prefix: text(),
    firstName: text(),
    nickname: text(),
    middleName: text(),
    lastName: text(),

    // Birthdate is partial for 78 of 178 filled rows (month and day, no year), so it is stored
    // as parts. Month and day are required together; the year is optional.
    birthYear: smallint(),
    birthMonth: smallint(),
    birthDay: smallint(),
    anniversary: date(), // Always a full date in the export.

    gender: gender(),
    maritalStatus: maritalStatus(),
    isChild: boolean().notNull().default(false),

    // From the export: true when Status is "active" and there is no Inactive Date.
    isActive: boolean().notNull().default(true),
    // Export "Membership" column: true when "Attendee"; "Non-attendee" and blank (76 of 245) are false.
    isAttendee: boolean().notNull().default(false),
    // No inactive reason or date: we do not track why, and updatedAt shows when isActive last changed.

    // Free-text medical notes (export "Medical Notes", empty in the current file). Sensitive: keep it
    // out of lists and logs, and limit who can read it.
    medicalNotes: text(),

    // The person's default phone and email, set by the importer: the mobile number and the home email
    // (falling back to work, then other, only if no home email exists). These are copies of values that
    // also live in the phone and email tables, not foreign keys, so keep them in step when editing.
    phone: text(), // E.164, same format as the phone table.
    email: text(), // Lower-cased, same as the email table.

    // The photo's key in file storage (the bucket is private, so links are made when read), and a
    // small copy of it, as a base64 data URL, for lists. Both null without a photo. Shown only in
    // People, so never select them elsewhere.
    photoKey: text(),
    photoThumbnail: text(),

    ...auditColumns,
  },
  (t) => [
    index("person_last_first_idx").on(t.lastName, t.firstName),
    // Every name field is optional, but a person must be identifiable by at least one of these.
    check(
      "person_has_a_name",
      sql`${t.firstName} is not null or ${t.lastName} is not null or ${t.nickname} is not null`,
    ),
    check("person_birth_month_range", sql`${t.birthMonth} between 1 and 12`),
    check("person_birth_day_range", sql`${t.birthDay} between 1 and 31`),
    check(
      "person_birth_parts_together",
      sql`(${t.birthMonth} is null) = (${t.birthDay} is null) and (${t.birthYear} is null or ${t.birthMonth} is not null)`,
    ),
  ],
)

// ---------------------------------------------------------------------------
// Household membership. A person can belong to more than one household (a child whose parent has
// remarried, say), so membership is its own table. Exactly one of a person's households is their
// main one (the one shown wherever a single household is needed); the database allows at most one.
// Current memberships only: there is no history, the audit columns are the only trail. A household's
// primary contact (household.primaryContactId) must be one of its members; the app keeps that true.
// ---------------------------------------------------------------------------

export const householdMember = peopleSchema.table(
  "household_member",
  {
    personId: uuid()
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    householdId: uuid()
      .notNull()
      .references(() => household.id, { onDelete: "cascade" }),
    isMain: boolean().notNull().default(false),
    ...auditColumns,
  },
  (t) => [
    primaryKey({ columns: [t.personId, t.householdId] }),
    index("household_member_household_idx").on(t.householdId),
    uniqueIndex("household_member_one_main_uq")
      .on(t.personId)
      .where(sql`${t.isMain}`),
  ],
)

// ---------------------------------------------------------------------------
// Contact details. The export has no Planning Center ids for these, so they only get a UUIDv7 key.
// Each person can hold several of each (told apart by label), so these are separate tables, not columns.
// ---------------------------------------------------------------------------

export const address = peopleSchema.table(
  "address",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    personId: uuid()
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    label: text().notNull(), // Free text, e.g. "home", "work", "mobile".
    address1: text(),
    address2: text(),
    address3: text(),
    city: text(),
    // Free text in the export (Gauteng, GP, Randburg, ...). TODO: normalise on import.
    province: text(),
    postalCode: text(),
    countryCode: text().default("ZA"), // ISO 3166-1 alpha-2
    ...auditColumns,
  },
  (t) => [index("address_person_idx").on(t.personId)],
)

export const phone = peopleSchema.table(
  "phone",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    personId: uuid()
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    label: text().notNull(), // Free text, e.g. "home", "work", "mobile".
    // E.164 (+27...). The export holds local "082 393 8947" style numbers.
    number: text().notNull(),
    ...auditColumns,
  },
  (t) => [
    index("phone_person_idx").on(t.personId),
    uniqueIndex("phone_person_number_uq").on(t.personId, t.number),
  ],
)

export const email = peopleSchema.table(
  "email",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    personId: uuid()
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    label: text().notNull(), // Free text, e.g. "home", "work", "mobile".
    address: text().notNull(), // Stored lower-cased.
    ...auditColumns,
  },
  (t) => [
    index("email_person_idx").on(t.personId),
    uniqueIndex("email_person_address_uq").on(t.personId, t.address),
  ],
)

// ---------------------------------------------------------------------------
// Recently selected people: the people each user last picked from their search results, for the
// dashboard card. Personal history, so no audit columns. A row goes when the user or the person
// is deleted. Only the newest few are kept (the server function that records a selection prunes
// the rest). The names shown come from the person row, so they are always current.
// ---------------------------------------------------------------------------

export const recentPerson = peopleSchema.table(
  "recent_person",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    personId: uuid()
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    selectedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    ...auditColumns,
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.personId] }),
    index("recent_person_user_time_idx").on(t.userId, t.selectedAt),
  ],
)

// ---------------------------------------------------------------------------
// Skills: an open list of plain labels, and who has each one. A skill that nobody has is deleted by
// the server function that removes it, so no screen is needed to clear typos.
// ---------------------------------------------------------------------------

export const skill = peopleSchema.table(
  "skill",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    name: text().notNull(), // As first typed; this is what screens show.
    // `skillKey(name)` from lib/skill-text: what makes two spellings the same skill.
    key: text().notNull().unique(),
    ...auditColumns,
  },
  // For suggestions that forgive typos (pg_trgm, created by the migration).
  (t) => [index("skill_key_trgm_idx").using("gin", t.key.op("gin_trgm_ops"))],
)

export const personSkill = peopleSchema.table(
  "person_skill",
  {
    personId: uuid()
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    skillId: uuid()
      .notNull()
      .references(() => skill.id, { onDelete: "cascade" }),
    ...auditColumns,
  },
  (t) => [
    primaryKey({ columns: [t.personId, t.skillId] }),
    index("person_skill_skill_idx").on(t.skillId),
  ],
)
