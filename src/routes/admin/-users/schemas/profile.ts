import * as v from "valibot"

/** The roles Better Auth's admin plugin knows about by default. */
export const ROLES = ["user", "admin"] as const
export type Role = (typeof ROLES)[number]

/** The fields of the profile form. Shared by the form (instant feedback) and the server. */
export const ProfileSchema = v.object({
  name: v.pipe(v.string("Enter a name"), v.trim(), v.nonEmpty("Name is required")),
  email: v.pipe(
    v.string("Enter an email address"),
    v.trim(),
    v.toLowerCase(),
    v.nonEmpty("Email is required"),
    v.email("Enter a valid email address"),
  ),
  role: v.picklist(ROLES, "Choose a role"),
})

export type ProfileInput = v.InferInput<typeof ProfileSchema>

/** What the server function receives: the form's fields plus which user they belong to. */
export const UpdateProfileSchema = v.object({
  userId: v.pipe(v.string(), v.minLength(1)),
  ...ProfileSchema.entries,
})
