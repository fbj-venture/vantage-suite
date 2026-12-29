// Stubbed from "ER Diagrams.drawio". Exported from ../schema.ts, so drizzle-kit picks it up.
//
// Templates and services each own their teams: scheduling a service copies a template's teams into the
// service_team tables, so changing one roster leaves the others alone.
//
// Leader rule: a team has zero or one leader, who must be one of its own assignments. The composite
// foreign keys enforce that. Postgres skips the check while leader_id is null.
// Removing the leader's assignment clears leader_id: ON DELETE SET NULL ("leader_id"), which drizzle
// cannot express, so migration 0014 sets it by hand. Keep it if these foreign keys are regenerated.
import { sql } from "drizzle-orm"
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgSchema,
  type PgTableExtraConfigValue,
  text,
  time,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

import { calendarEvent } from "./calendar"
import { person } from "./people"

export const servingSchema = pgSchema("serving")

// Same audit columns as people.ts: createdBy/updatedBy hold the NAME of the person who made the change,
// and every update must set updatedBy explicitly.
const auditColumns = {
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  createdBy: text().notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  updatedBy: text().notNull(),
}

const id = () =>
  uuid()
    .primaryKey()
    .default(sql`uuidv7()`)

// ---------------------------------------------------------------------------
// Templates.
// ---------------------------------------------------------------------------

// How often a template's services happen.
export const frequency = servingSchema.enum("frequency", ["once", "fixed", "repeating"])
export const repeatUnit = servingSchema.enum("repeat_unit", ["week", "month"])

export const template = servingSchema.table("template", {
  id: id(),
  title: text().notNull(),
  notes: text(),
  position: integer().notNull().default(0), // Order in the list; ties go by title.
  frequency: frequency().notNull().default("repeating"),
  repeatEvery: integer().notNull().default(1), // Weeks or months between services.
  repeatUnit: repeatUnit().notNull().default("week"),
  occurrences: integer(), // How many services, when the frequency is fixed.
  // Copied to each service's calendar event. Services cannot be created until both are set.
  startTime: time(),
  endTime: time(),
  ...auditColumns,
})

// The leader callbacks need their return type spelled out: team and its people reference each other.

// ---------------------------------------------------------------------------
// A template's own teams.
// ---------------------------------------------------------------------------

export const team = servingSchema.table(
  "team",
  {
    id: id(),
    templateId: uuid()
      .notNull()
      .references(() => template.id, { onDelete: "cascade" }),
    name: text().notNull(),
    description: text(),
    leaderId: uuid(), // A team_person of this team.
    position: integer().notNull().default(0), // Order within the template; ties go by id.
    ...auditColumns,
  },
  (t): PgTableExtraConfigValue[] => [
    foreignKey({
      name: "team_leader_fk",
      columns: [t.leaderId, t.id],
      foreignColumns: [teamPerson.id, teamPerson.teamId],
    }),
    index("team_template_idx").on(t.templateId),
  ],
)

export const teamRole = servingSchema.table(
  "team_role",
  {
    id: id(),
    teamId: uuid()
      .notNull()
      .references(() => team.id, { onDelete: "cascade" }),
    name: text().notNull(),
    description: text(),
    ...auditColumns,
  },
  (t) => [
    unique("team_role_id_team_uq").on(t.id, t.teamId), // Target of team_person's foreign key.
    index("team_role_team_idx").on(t.teamId),
  ],
)

export const teamPerson = servingSchema.table(
  "team_person",
  {
    id: id(),
    teamRoleId: uuid().notNull(),
    // Copied from the role; the composite foreign key below keeps the two in step.
    teamId: uuid()
      .notNull()
      .references(() => team.id, { onDelete: "cascade" }),
    personId: uuid()
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    ...auditColumns,
  },
  (t) => [
    foreignKey({
      name: "team_person_role_fk",
      columns: [t.teamRoleId, t.teamId],
      foreignColumns: [teamRole.id, teamRole.teamId],
    }).onDelete("cascade"),
    unique("team_person_role_person_uq").on(t.teamRoleId, t.personId),
    unique("team_person_id_team_uq").on(t.id, t.teamId), // Target of team's leader foreign key.
    index("team_person_team_idx").on(t.teamId),
    index("team_person_person_idx").on(t.personId),
  ],
)

// ---------------------------------------------------------------------------
// Services. Calendar owns dates, so each service links to its calendar event.
// ---------------------------------------------------------------------------

export const sermonSeries = servingSchema.table("sermon_series", {
  id: id(),
  title: text().notNull(),
  description: text(),
  // Optional image file. The file lives in file storage and this holds its key; null means no image.
  seriesImage: text(),
  ...auditColumns,
})

export const service = servingSchema.table(
  "service",
  {
    id: id(),
    // The template the service was created from. Null if none.
    templateId: uuid().references(() => template.id, { onDelete: "set null" }),
    title: text().notNull(), // The app keeps the event's title in step with this one.
    // Refused (no cascade) while a service uses the event, so a roster cannot vanish by accident.
    eventId: uuid()
      .notNull()
      .unique()
      .references(() => calendarEvent.id),
    notes: text(),
    sermonTitle: text(),
    sermonSeriesId: uuid().references(() => sermonSeries.id, { onDelete: "set null" }),
    songListUrl: text(), // One link, such as a playlist, for all its songs.
    ...auditColumns,
  },
  (t) => [
    index("service_sermon_series_idx").on(t.sermonSeriesId),
    index("service_template_idx").on(t.templateId),
  ],
)

// ---------------------------------------------------------------------------
// A service's own teams.
// ---------------------------------------------------------------------------

export const serviceTeam = servingSchema.table(
  "service_team",
  {
    id: id(),
    serviceId: uuid()
      .notNull()
      .references(() => service.id, { onDelete: "cascade" }),
    name: text().notNull(),
    description: text(),
    leaderId: uuid(), // A service_team_person of this team.
    position: integer().notNull().default(0), // Copied from the template's team.
    ...auditColumns,
  },
  (t): PgTableExtraConfigValue[] => [
    foreignKey({
      name: "service_team_leader_fk",
      columns: [t.leaderId, t.id],
      foreignColumns: [serviceTeamPerson.id, serviceTeamPerson.teamId],
    }),
  ],
)

export const serviceTeamRole = servingSchema.table(
  "service_team_role",
  {
    id: id(),
    teamId: uuid()
      .notNull()
      .references(() => serviceTeam.id, { onDelete: "cascade" }),
    // The template role this one is filled from: its people are who can be picked. Null for a role added
    // to this service only. The app must check that it belongs to the service's template.
    sourceRoleId: uuid().references(() => teamRole.id, { onDelete: "set null" }),
    name: text().notNull(),
    description: text(),
    ...auditColumns,
  },
  (t) => [
    unique("service_team_role_id_team_uq").on(t.id, t.teamId),
    unique("service_team_role_team_source_uq").on(t.teamId, t.sourceRoleId),
    index("service_team_role_team_idx").on(t.teamId),
    index("service_team_role_source_idx").on(t.sourceRoleId),
  ],
)

export const reply = servingSchema.enum("reply", ["accepted", "declined"])

export const serviceTeamPerson = servingSchema.table(
  "service_team_person",
  {
    id: id(),
    teamRoleId: uuid().notNull(),
    teamId: uuid()
      .notNull()
      .references(() => serviceTeam.id, { onDelete: "cascade" }),
    personId: uuid()
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    // What they, or someone answering for them, said. Null until then; updatedBy says who.
    reply: reply(),
    repliedAt: timestamp({ withTimezone: true }),
    repliedBy: text(),
    declineReason: text(), // Why, when an acceptance was taken back.
    ...auditColumns,
  },
  (t) => [
    foreignKey({
      name: "service_team_person_role_fk",
      columns: [t.teamRoleId, t.teamId],
      foreignColumns: [serviceTeamRole.id, serviceTeamRole.teamId],
    }).onDelete("cascade"),
    unique("service_team_person_role_person_uq").on(t.teamRoleId, t.personId),
    unique("service_team_person_id_team_uq").on(t.id, t.teamId),
    index("service_team_person_team_idx").on(t.teamId),
    index("service_team_person_person_idx").on(t.personId),
  ],
)

// ---------------------------------------------------------------------------
// People who let the other adults in their households answer for them: a row means they do.
// ---------------------------------------------------------------------------

export const householdAnswers = servingSchema.table("household_answers", {
  personId: uuid()
    .primaryKey()
    .references(() => person.id, { onDelete: "cascade" }),
  ...auditColumns,
})

// ---------------------------------------------------------------------------
// Every acceptance or decline made for someone else: createdBy made it, at createdAt. Rows are only
// added. No foreign keys, and names copied at the time, so it outlives the roster and the service.
// ---------------------------------------------------------------------------

export const behalfReply = servingSchema.table(
  "behalf_reply",
  {
    id: id(),
    assignmentId: uuid().notNull(), // The service_team_person answered for.
    personId: uuid().notNull(),
    personName: text().notNull(),
    serviceTitle: text().notNull(),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    team: text().notNull(),
    role: text().notNull(),
    reply: reply().notNull(),
    declineReason: text(),
    ...auditColumns,
  },
  (t) => [index("behalf_reply_person_idx").on(t.personId, t.createdAt)],
)

// ---------------------------------------------------------------------------
// Blockout dates: when a person is not available to serve.
// ---------------------------------------------------------------------------

export const blockout = servingSchema.table(
  "blockout",
  {
    id: id(),
    personId: uuid()
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    fromDate: date({ mode: "string" }).notNull(),
    toDate: date({ mode: "string" }).notNull(), // Included; the same as fromDate for one day.
    reason: text(),
    ...auditColumns,
  },
  (t) => [
    check("blockout_dates_ck", sql`${t.toDate} >= ${t.fromDate}`),
    index("blockout_person_idx").on(t.personId, t.toDate),
  ],
)

// ---------------------------------------------------------------------------
// Order of service: a service's items, each of a kind that editors name.
// ---------------------------------------------------------------------------

// What an item of a kind holds: free text, or songs from the library.
export const itemBehaviour = servingSchema.enum("item_behaviour", ["text", "song"])

export const itemKind = servingSchema.table(
  "item_kind",
  {
    id: id(),
    name: text().notNull(),
    behaviour: itemBehaviour().notNull(), // Never changes: items are filled in to suit it.
    position: integer().notNull().default(0),
    ...auditColumns,
  },
  (t) => [uniqueIndex("item_kind_name_uq").on(sql`lower(${t.name})`)],
)

export const song = servingSchema.table(
  "song",
  {
    id: id(),
    title: text().notNull(),
    author: text(),
    url: text(),
    ...auditColumns,
  },
  (t) => [
    uniqueIndex("song_title_author_uq").on(
      sql`lower(${t.title})`,
      sql`lower(coalesce(${t.author}, ''))`,
    ),
  ],
)

export const orderItem = servingSchema.table(
  "order_item",
  {
    id: id(),
    serviceId: uuid()
      .notNull()
      .references(() => service.id, { onDelete: "cascade" }),
    // No cascade: a kind in use cannot be deleted.
    kindId: uuid()
      .notNull()
      .references(() => itemKind.id),
    position: integer().notNull().default(0),
    text: text(),
    notes: text(),
    ...auditColumns,
  },
  (t) => [
    index("order_item_service_idx").on(t.serviceId),
    index("order_item_kind_idx").on(t.kindId),
  ],
)

export const orderItemSong = servingSchema.table(
  "order_item_song",
  {
    id: id(),
    itemId: uuid()
      .notNull()
      .references(() => orderItem.id, { onDelete: "cascade" }),
    // No cascade: a song in use cannot be deleted.
    songId: uuid()
      .notNull()
      .references(() => song.id),
    position: integer().notNull().default(0),
    ...auditColumns,
  },
  (t) => [
    unique("order_item_song_uq").on(t.itemId, t.songId),
    index("order_item_song_song_idx").on(t.songId),
  ],
)

// ---------------------------------------------------------------------------
// Notifications: the emails sent about a service, and what each one said.
// ---------------------------------------------------------------------------

export const notification = servingSchema.table(
  "notification",
  {
    id: id(),
    serviceId: uuid()
      .notNull()
      .references(() => service.id, { onDelete: "cascade" }),
    personId: uuid() // Who it was sent to.
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    address: text().notNull(),
    // The one-off link, kept only as a hash. Null for an email without one.
    tokenHash: text().unique(),
    expiresAt: timestamp({ withTimezone: true }),
    usedAt: timestamp({ withTimezone: true }),
    sentAt: timestamp({ withTimezone: true }), // Null when it failed.
    error: text(),
    ...auditColumns, // createdBy is who pressed Send.
  },
  (t) => [index("notification_service_idx").on(t.serviceId)],
)

export const notificationItem = servingSchema.table(
  "notification_item",
  {
    id: id(),
    notificationId: uuid()
      .notNull()
      .references(() => notification.id, { onDelete: "cascade" }),
    personId: uuid() // Who is serving.
      .notNull()
      .references(() => person.id, { onDelete: "cascade" }),
    // As they were when sent, so a later change shows.
    team: text().notNull(),
    role: text().notNull(),
    startsAt: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [index("notification_item_notification_idx").on(t.notificationId)],
)
