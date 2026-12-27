// The Calendar module's tables. Calendar owns dates: other modules link to an event rather than
// keeping a date of their own. Other modules import from "#/calendar", not from here.
import { sql } from "drizzle-orm"
import { index, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core"

export const calendarSchema = pgSchema("calendar")

export const calendarEvent = calendarSchema.table(
  "event",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    title: text().notNull(),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    endsAt: timestamp({ withTimezone: true }), // Null when not known.
    // Same audit columns as people.ts: the NAME of whoever made the change.
    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    createdBy: text().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    updatedBy: text().notNull(),
  },
  (t) => [index("event_starts_at_idx").on(t.startsAt)],
)
