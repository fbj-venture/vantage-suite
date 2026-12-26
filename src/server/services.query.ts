import { and, asc, eq, gte, lt } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

import { calendarEvent } from "#/calendar"
import { sermonSeries, service } from "#/db/schema"

/** Services with their date and sermon series. The date is the linked calendar event's. */
const services = <T extends Record<string, unknown>>(db: NodePgDatabase<T>) =>
  db
    .select({
      id: service.id,
      title: service.title,
      startsAt: calendarEvent.startsAt,
      sermonTitle: service.sermonTitle,
      seriesTitle: sermonSeries.title,
      imageKey: sermonSeries.seriesImage,
    })
    .from(service)
    .innerJoin(calendarEvent, eq(calendarEvent.id, service.eventId))
    .leftJoin(sermonSeries, eq(sermonSeries.id, service.sermonSeriesId))

/** Services starting from `from` up to, not including, `to`, earliest first. */
export const upcomingServicesQuery = <T extends Record<string, unknown>>(
  db: NodePgDatabase<T>,
  from: Date,
  to: Date,
) =>
  services(db)
    .where(and(gte(calendarEvent.startsAt, from), lt(calendarEvent.startsAt, to)))
    .orderBy(asc(calendarEvent.startsAt), asc(service.title))

export const serviceByIdQuery = <T extends Record<string, unknown>>(
  db: NodePgDatabase<T>,
  id: string,
) => services(db).where(eq(service.id, id))
