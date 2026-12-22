import { text, timestamp, uuid } from "drizzle-orm/pg-core"

import { authSchema, user } from "./auth-schema"
import { person } from "./people"

/**
 * Which person an account belongs to: one account per person and one person per account. It is a
 * table of its own so the generated auth schema stays as Better Auth makes it.
 */
export const userPerson = authSchema.table("user_person", {
  userId: text()
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  personId: uuid()
    .notNull()
    .unique()
    .references(() => person.id, { onDelete: "cascade" }),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  createdBy: text().notNull(),
})
