import { calendarEvent } from "#/calendar"
import { asc, eq } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { sermonSeries, service } from "#/db/schema"
import { sortSeries } from "#/lib/series-rules"

/** Every series with its services, earliest first. */
export async function seriesWithServices<T extends Record<string, unknown>>(db: NodePgDatabase<T>) {
  const [series, services] = await Promise.all([
    db
      .select({
        id: sermonSeries.id,
        title: sermonSeries.title,
        description: sermonSeries.description,
        imageKey: sermonSeries.seriesImage,
      })
      .from(sermonSeries),
    db
      .select({
        id: service.id,
        seriesId: service.sermonSeriesId,
        title: service.title,
        sermonTitle: service.sermonTitle,
        startsAt: calendarEvent.startsAt,
      })
      .from(service)
      .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
      .orderBy(asc(calendarEvent.startsAt)),
  ])
  return sortSeries(
    series.map((row) => ({ ...row, services: services.filter((s) => s.seriesId === row.id) })),
  )
}

type Tx = Parameters<Parameters<NodePgDatabase<Record<string, unknown>>["transaction"]>[0]>[0]
type SeriesInput = { title: string; description: string | null }

const GONE = "That series no longer exists."
const fail = (error: string) => ({ ok: false as const, error })

export async function createSeries(tx: Tx, input: SeriesInput, by: string) {
  const [row] = await tx
    .insert(sermonSeries)
    .values({ ...input, createdBy: by, updatedBy: by })
    .returning({ id: sermonSeries.id })
  return { ok: true as const, id: row.id }
}

export async function updateSeries(tx: Tx, id: string, input: SeriesInput, by: string) {
  const rows = await tx
    .update(sermonSeries)
    .set({ ...input, updatedBy: by })
    .where(eq(sermonSeries.id, id))
    .returning({ id: sermonSeries.id })
  return rows.length ? { ok: true as const, id } : fail(GONE)
}

/** Deletes a series no service uses, and returns the key of its image for the caller to discard. */
export async function deleteSeries(tx: Tx, id: string) {
  // Locked, so that no service can be added to it before it goes.
  const [row] = await tx
    .select({ imageKey: sermonSeries.seriesImage })
    .from(sermonSeries)
    .where(eq(sermonSeries.id, id))
    .for("update")
  if (!row) return fail(GONE)
  const used = await tx.$count(service, eq(service.sermonSeriesId, id))
  if (used > 0) {
    const uses = used === 1 ? "1 service uses" : `${used} services use`
    return fail(`${uses} this series, so it cannot be deleted.`)
  }
  await tx.delete(sermonSeries).where(eq(sermonSeries.id, id))
  return { ok: true as const, imageKey: row.imageKey }
}
