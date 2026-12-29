import { createServerFn } from "@tanstack/react-start"
import { asc } from "drizzle-orm"
import * as v from "valibot"

import { db } from "#/db"
import { sermonSeries } from "#/db/schema"
import { shortName } from "#/lib/person-format"
import { searchTerms } from "#/lib/search-text"
import {
  isPastService,
  mayChangeService,
  neighbours,
  SERMON_TITLE_MAX,
  SERVICE_NOTES_MAX,
  SERVICE_TITLE_MAX,
} from "#/lib/service-rules"
import { TEMPLATE_NAME_MAX, TEMPLATE_TEXT_MAX, tidyName } from "#/lib/template-rules"
import { canEditServices, canSchedule } from "#/permissions/serving-permissions"
import { unlessPast } from "#/server/past-service"
import { requireEditor } from "#/server/require-editor"
import { requireScheduler } from "#/server/require-scheduler"
import { requireServingViewer } from "#/server/require-serving-viewer"
import { lineupServicesQuery } from "#/server/lineup.query"
import { answeredByOthers, declineReasons, notifyStatuses } from "#/server/notify.query"
import * as services from "#/server/service-detail.query"
import { fileUrl } from "#/server/storage"
import { searchPeopleQuery } from "#/server/templates.query"

const Id = v.pipe(v.string(), v.uuid())
const named = (max: number) =>
  v.pipe(v.string(), v.transform(tidyName), v.minLength(1, "A name is needed"), v.maxLength(max))
/** Optional text; empty is stored as null. */
const optional = (max: number) =>
  v.pipe(
    v.string(),
    v.trim(),
    v.maxLength(max),
    v.transform((text) => text || null),
  )
const Part = { name: named(TEMPLATE_NAME_MAX), description: optional(TEMPLATE_TEXT_MAX) }

/**
 * One service with its roster, or null. Only those who may change it are given the people to pick
 * from, and only schedulers the series.
 */
export const getServiceDetail = createServerFn({ method: "GET" })
  .middleware([requireServingViewer])
  .validator(v.object({ serviceId: Id }))
  .handler(async ({ data, context }) => {
    const found = await services.serviceDetail(db, data.serviceId)
    if (!found) return null
    const edits = canEditServices(context.ability)
    const schedules = canSchedule(context.ability)
    const now = new Date()
    const { imageKey, teams, unavailable, ...rest } = found
    return {
      ...rest,
      imageUrl: imageKey ? await fileUrl(imageKey) : null,
      // A past service is read-only to all but schedulers.
      canEdit: mayChangeService(found.startsAt, now, { edit: edits, schedule: schedules }),
      // The services before and after this one, by when they start.
      ...neighbours(await lineupServicesQuery(db), data.serviceId),
      // Who is blocked out on this date, and why. For editors only.
      unavailable: edits ? unavailable : {},
      // Changing the service's own details, and deleting it.
      canSchedule: schedules,
      // Who has been told and what they answered, by assignment. For editors only.
      statuses: edits ? await notifyStatuses(db, data.serviceId) : {},
      declineReasons: edits ? await declineReasons(db, data.serviceId) : {},
      answeredBy: edits ? await answeredByOthers(db, data.serviceId) : {},
      past: isPastService(found.startsAt, now),
      teams: edits
        ? teams
        : teams.map((team) => ({
            ...team,
            roles: team.roles.map((role) => ({ ...role, pool: [] as typeof role.pool })),
          })),
      series: schedules
        ? await db
            .select({ id: sermonSeries.id, title: sermonSeries.title })
            .from(sermonSeries)
            .orderBy(asc(sermonSeries.title))
        : [],
    }
  })

/** Active people whose names match, to add to a role. */
export const searchServicePeople = createServerFn({ method: "GET" })
  .middleware([requireEditor])
  .validator(v.object({ serviceId: Id, text: v.pipe(v.string(), v.maxLength(200)) }))
  .handler(async ({ data }) => {
    const terms = searchTerms(data.text)
    if (terms.length === 0) return []
    const rows = await searchPeopleQuery(db, terms)
    const away = await services.unavailableForService(
      db,
      data.serviceId,
      rows.map((row) => row.id),
    )
    return rows.map(({ id, isChild, ...name }) => ({
      personId: id,
      unavailable: id in away,
      isChild,
      name: shortName(name),
    }))
  })

export const updateService = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(
    v.object({
      serviceId: Id,
      title: named(SERVICE_TITLE_MAX),
      date: v.pipe(v.string(), v.isoDate()),
      startTime: v.pipe(v.string(), v.isoTime()),
      endTime: v.pipe(v.string(), v.isoTime()),
      notes: optional(SERVICE_NOTES_MAX),
      sermonTitle: optional(SERMON_TITLE_MAX),
      seriesId: v.nullable(Id),
    }),
  )
  .handler(({ data: { serviceId, ...input }, context }) =>
    db.transaction((tx) => services.updateService(tx, serviceId, input, context.name)),
  )

export const deleteService = createServerFn({ method: "POST" })
  .middleware([requireScheduler])
  .validator(v.object({ serviceId: Id }))
  .handler(({ data }) => db.transaction((tx) => services.deleteService(tx, data.serviceId)))

export const addServiceTeam = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ serviceId: Id, ...Part }))
  .handler(({ data: { serviceId, ...input }, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { service: serviceId }, context.maySchedule, () =>
        services.addServiceTeam(tx, serviceId, input, context.name),
      ),
    ),
  )

export const updateServiceTeam = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ teamId: Id, ...Part }))
  .handler(({ data: { teamId, ...input }, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { team: teamId }, context.maySchedule, () =>
        services.updateServiceTeam(tx, teamId, input, context.name),
      ),
    ),
  )

export const deleteServiceTeam = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ teamId: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { team: data.teamId }, context.maySchedule, () =>
        services.deleteServiceTeam(tx, data.teamId),
      ),
    ),
  )

export const addServiceRole = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ teamId: Id, ...Part }))
  .handler(({ data: { teamId, ...input }, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { team: teamId }, context.maySchedule, () =>
        services.addServiceRole(tx, teamId, input, context.name),
      ),
    ),
  )

export const updateServiceRole = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ roleId: Id, ...Part }))
  .handler(({ data: { roleId, ...input }, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { role: roleId }, context.maySchedule, () =>
        services.updateServiceRole(tx, roleId, input, context.name),
      ),
    ),
  )

export const deleteServiceRole = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ roleId: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { role: data.roleId }, context.maySchedule, () =>
        services.deleteServiceRole(tx, data.roleId),
      ),
    ),
  )

export const addServicePerson = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ roleId: Id, personId: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { role: data.roleId }, context.maySchedule, () =>
        services.addServicePerson(tx, data.roleId, data.personId, context.name),
      ),
    ),
  )

export const removeServicePerson = createServerFn({ method: "POST" })
  .middleware([requireEditor])
  .validator(v.object({ assignmentId: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) =>
      unlessPast(tx, { assignment: data.assignmentId }, context.maySchedule, () =>
        services.removeServicePerson(tx, data.assignmentId),
      ),
    ),
  )
