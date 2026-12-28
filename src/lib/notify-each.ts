/* Notify for several services at once: each is sent separately, and what happened is added up. */

type Batch = { serviceId: string; label: string; recipientIds: string[] }

type Sent = { ok: true; sent: number; failed: { name: string }[] } | { ok: false; error: string }

/** One service failing does not stop the rest; `errors` names the ones that did. */
export async function sendEach(
  batches: Batch[],
  send: (serviceId: string, recipientIds: string[]) => Promise<Sent>,
) {
  const outcome = { sent: 0, failed: [] as string[], errors: [] as string[] }
  // In turn, so the emails are not all sent at the same moment.
  for (const { serviceId, label, recipientIds } of batches) {
    if (recipientIds.length === 0) continue
    try {
      const result = await send(serviceId, recipientIds)
      if (!result.ok) {
        outcome.errors.push(`${label}: ${result.error}`)
        continue
      }
      outcome.sent += result.sent
      outcome.failed.push(...result.failed.map((person) => person.name))
    } catch {
      outcome.errors.push(`${label}: the notifications could not be sent.`)
    }
  }
  return outcome
}
