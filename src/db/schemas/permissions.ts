import { relations } from "drizzle-orm"
import { index, jsonb, pgEnum, text } from "drizzle-orm/pg-core"
import type { UserPreferences } from "#/lib/preferences"
import { authSchema, user } from "./auth-schema"

export const peoplePermissions = pgEnum("people_permissions", ["viewer", "editor", "all"])
export const servingPermissions = pgEnum("serving_permissions", [
  "viewer",
  "editor",
  "scheduler",
  "template-editor",
  "all",
])
export const groupsPermissions = pgEnum("groups_permissions", ["viewer", "all"])
export const shepherdingPermissions = pgEnum("shepherding_permissions", ["viewer", "all"])
export const calendarPermissions = pgEnum("calendar_permissions", ["viewer", "all"])

export const permission = authSchema.table(
  "user_permissions",
  {
    userId: text("user_id")
      .primaryKey()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    people: peoplePermissions().array(),
    serving: servingPermissions().array(),
    groups: groupsPermissions().array(),
    shepherding: shepherdingPermissions().array(),
    calendar: calendarPermissions().array(),
    // The user's own settings (theme, dashboard order). Untyped at runtime: always read it
    // through parsePreferences, never trust the stored shape.
    preferences: jsonb("preferences").$type<UserPreferences>().notNull().default({}),
  },
  (t) => [index("user_permissions_user_fk").on(t.userId)],
)

export const permissionsRelations = relations(permission, ({ one }) => ({
  user: one(user, {
    fields: [permission.userId],
    references: [user.id],
  }),
}))
