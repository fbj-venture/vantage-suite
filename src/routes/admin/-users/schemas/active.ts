import * as v from "valibot"

export const REASON_MAX = 500

const fields = {
  active: v.boolean(),
  reason: v.pipe(
    v.string("Enter a reason"),
    v.trim(),
    v.maxLength(REASON_MAX, `Keep the reason under ${REASON_MAX} characters`),
  ),
}

const REASON_REQUIRED = "Give a reason for making this user inactive"

/**
 * The fields of the active dialog. Shared by the form (instant feedback) and the server. A
 * reason is only needed when making someone inactive.
 */
export const ActiveSchema = v.pipe(
  v.object(fields),
  v.forward(
    v.check((input) => input.active || input.reason !== "", REASON_REQUIRED),
    ["reason"],
  ),
)

export type ActiveInput = v.InferInput<typeof ActiveSchema>

/** What the server function receives: the form's fields plus which user they belong to. */
export const SetActiveSchema = v.pipe(
  v.object({ userId: v.pipe(v.string(), v.minLength(1)), ...fields }),
  v.forward(
    v.check((input) => input.active || input.reason !== "", REASON_REQUIRED),
    ["reason"],
  ),
)
