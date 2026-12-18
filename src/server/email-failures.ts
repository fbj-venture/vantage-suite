import { AsyncLocalStorage } from "node:async_hooks"

/**
 * Better Auth catches errors thrown by our email callbacks, logs them, and carries on as if the
 * email had gone out. That is right for the public "forgot password" form (it must answer the
 * same either way), but an admin who adds a user needs to be told when the email failed.
 *
 * `captureEmailFailure` runs an action and returns the failure, if any, that the mailer
 * reported while it ran. `reportEmailFailure` is called by the mailer when a send fails.
 */
const store = new AsyncLocalStorage<{ error?: string }>()

export async function captureEmailFailure<T>(action: () => Promise<T>) {
  const scope: { error?: string } = {}
  const result = await store.run(scope, action)
  return { result, error: scope.error }
}

export function reportEmailFailure(message: string) {
  const scope = store.getStore()
  if (scope) scope.error = message
}
