import { createServerFn } from "@tanstack/react-start"
import * as v from "valibot"

import { db } from "#/db"
import { shortName } from "#/lib/person-format"
import { searchTerms } from "#/lib/search-text"
import { INTERVAL_MAX, SERVICE_BATCH_MAX } from "#/lib/service-dates"
import { upcomingWindow } from "#/lib/service-schedule"
import { TEMPLATE_NAME_MAX, TEMPLATE_TEXT_MAX, tidyName } from "#/lib/template-rules"
import { requireTemplateEditor } from "#/server/require-template-editor"
import * as templates from "#/server/templates.query"

const Id = v.pipe(v.string(), v.uuid())
const Name = v.pipe(
  v.string(),
  v.transform(tidyName),
  v.minLength(1, "A name is needed"),
  v.maxLength(TEMPLATE_NAME_MAX),
)
/** Optional text; empty is stored as null. */
const Text = v.pipe(
  v.string(),
  v.trim(),
  v.maxLength(TEMPLATE_TEXT_MAX),
  v.transform((text) => text || null),
)
const Template = { title: Name, notes: Text }
const Part = { name: Name, description: Text }

/** The start of today: services from then on are upcoming. */
const today = () => upcomingWindow(new Date()).from

/** Every template. */
export const listTemplates = createServerFn({ method: "GET" })
  .middleware([requireTemplateEditor])
  .handler(() => templates.listTemplatesQuery(db))

/** One template, or null. */
export const getTemplate = createServerFn({ method: "GET" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ templateId: Id }))
  .handler(({ data }) => templates.templateDetail(db, data.templateId))

/** Active people whose names match, to add to a role. */
export const searchTemplatePeople = createServerFn({ method: "GET" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ text: v.pipe(v.string(), v.maxLength(200)) }))
  .handler(async ({ data }) => {
    const terms = searchTerms(data.text)
    if (terms.length === 0) return []
    const rows = await templates.searchPeopleQuery(db, terms)
    return rows.map(({ id, isChild, ...name }) => ({ id, isChild, name: shortName(name) }))
  })

export const reorderTemplates = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ templateIds: v.pipe(v.array(Id), v.maxLength(500)) }))
  .handler(({ data, context }) =>
    db.transaction((tx) => templates.reorderTemplates(tx, data.templateIds, context.name)),
  )

export const createTemplate = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object(Template))
  .handler(({ data, context }) =>
    db.transaction((tx) => templates.createTemplate(tx, data, context.name)),
  )

export const updateTemplate = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ templateId: Id, ...Template }))
  .handler(({ data: { templateId, ...input }, context }) =>
    db.transaction((tx) => templates.updateTemplate(tx, templateId, input, context.name)),
  )

export const updateTemplateSchedule = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(
    v.object({
      templateId: Id,
      frequency: v.picklist(["once", "fixed", "repeating"]),
      repeatEvery: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(INTERVAL_MAX)),
      repeatUnit: v.picklist(["week", "month"]),
      occurrences: v.nullable(
        v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(SERVICE_BATCH_MAX)),
      ),
      startTime: v.pipe(v.string(), v.isoTime()),
      endTime: v.pipe(v.string(), v.isoTime()),
    }),
  )
  .handler(({ data: { templateId, ...schedule }, context }) =>
    db.transaction((tx) => templates.updateSchedule(tx, templateId, schedule, context.name)),
  )

export const duplicateTemplate = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ templateId: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) => templates.duplicateTemplate(tx, data.templateId, context.name)),
  )

export const deleteTemplate = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ templateId: Id }))
  .handler(({ data }) =>
    db.transaction((tx) => templates.deleteTemplate(tx, data.templateId, today())),
  )

export const addTeam = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ templateId: Id, ...Part }))
  .handler(({ data: { templateId, ...input }, context }) =>
    db.transaction((tx) => templates.addTeam(tx, templateId, input, context.name)),
  )

export const reorderTeams = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ templateId: Id, teamIds: v.pipe(v.array(Id), v.maxLength(100)) }))
  .handler(({ data, context }) =>
    db.transaction((tx) => templates.reorderTeams(tx, data.templateId, data.teamIds, context.name)),
  )

export const updateTeam = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ teamId: Id, ...Part }))
  .handler(({ data: { teamId, ...input }, context }) =>
    db.transaction((tx) => templates.updateTeam(tx, teamId, input, context.name)),
  )

export const deleteTeam = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ teamId: Id }))
  .handler(({ data }) => db.transaction((tx) => templates.deleteTeam(tx, data.teamId, today())))

export const addRole = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ teamId: Id, ...Part }))
  .handler(({ data: { teamId, ...input }, context }) =>
    db.transaction((tx) => templates.addRole(tx, teamId, input, context.name)),
  )

export const updateRole = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ roleId: Id, ...Part }))
  .handler(({ data: { roleId, ...input }, context }) =>
    db.transaction((tx) => templates.updateRole(tx, roleId, input, context.name)),
  )

export const deleteRole = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ roleId: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) => templates.deleteRole(tx, data.roleId, today(), context.name)),
  )

export const addTemplatePerson = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ roleId: Id, personId: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) => templates.addPerson(tx, data.roleId, data.personId, context.name)),
  )

export const removeTemplatePerson = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ assignmentId: Id }))
  .handler(({ data, context }) =>
    db.transaction((tx) => templates.removePerson(tx, data.assignmentId, context.name)),
  )

export const setTeamLeader = createServerFn({ method: "POST" })
  .middleware([requireTemplateEditor])
  .validator(v.object({ teamId: Id, personId: v.nullable(Id) }))
  .handler(({ data, context }) =>
    db.transaction((tx) => templates.setLeader(tx, data.teamId, data.personId, context.name)),
  )
