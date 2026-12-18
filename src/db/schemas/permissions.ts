import { relations } from "drizzle-orm"
import { index, pgEnum, text } from "drizzle-orm/pg-core"
import { authSchema, user } from "./auth-schema"

export const peoplePermissions = pgEnum("people_permissions", ["viewer", "editor"])

export const permission = authSchema.table(
  "user_permissions",
  {
    userId: text("user_id")
      .primaryKey()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    people: peoplePermissions().array(),
  },
  (t) => [index("user_permissions_user_fk").on(t.userId)],
)

export const permissionsRelations = relations(permission, ({ one }) => ({
  user: one(user, {
    fields: [permission.userId],
    references: [user.id],
  }),
}))
