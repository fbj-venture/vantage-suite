import { useQuery } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import {
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  CopyIcon,
  LayoutTemplateIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"
import { useState } from "react"
import * as v from "valibot"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Spinner } from "#/components/spinner"
import { Button } from "#/components/ui/button"
import { applyRosterChanges } from "#/lib/roster-changes"
import { scheduleText } from "#/lib/service-dates"
import { EmptyPage } from "../-components/empty-page"
import { ScheduleDialog } from "../-components/schedule-dialog"
import { SortableTeams } from "../-components/sortable-teams"
import { DeleteDialog, NameDialog } from "../-components/template-dialogs"
import {
  addTeam,
  deleteTemplate,
  duplicateTemplate,
  updateTemplate,
} from "../-components/templates.fn"
import { templateOptions } from "../-components/templates.queries"
import { tempId, usePendingRoster, useServingChange } from "../-components/use-serving-change"

const IdSchema = v.pipe(v.string(), v.uuid())

export const Route = createFileRoute("/serving/templates/$templateId")({
  // A malformed id cannot be a template, so skip it.
  loader: ({ context, params }) =>
    v.is(IdSchema, params.templateId)
      ? context.queryClient.query(templateOptions(params.templateId))
      : null,
  component: TemplatePage,
})

function TemplatePage() {
  const { templateId } = Route.useParams()
  const validId = v.is(IdSchema, templateId)
  const { data: template, isError } = useQuery({
    ...templateOptions(templateId),
    enabled: validId,
  })
  const navigate = useNavigate()
  const { run } = useServingChange()
  // On its own, so only duplicating turns its button's spinner.
  const duplicating = useServingChange()
  // Teams start open, a new one included.
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  // As saved, with the changes still on their way laid over.
  const teams = applyRosterChanges(template?.teams ?? [], usePendingRoster(templateId))
  const allClosed = teams.every((team) => closed.has(team.id))
  const open = (id: string) =>
    navigate({ to: "/serving/templates/$templateId", params: { templateId: id } })

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent="/serving/templates" current={template?.title ?? "Template"} />

      {isError ? (
        <p role="alert" className="text-sm text-destructive">
          The template could not be loaded.
        </p>
      ) : !validId || template === null ? (
        <EmptyPage icon={LayoutTemplateIcon} title="Template not found">
          It may have been deleted.
        </EmptyPage>
      ) : !template ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <>
          <header className="flex flex-col gap-2">
            <div className="flex flex-wrap items-start gap-3">
              <h1 className="min-w-0 basis-full font-display text-xl font-bold break-words sm:flex-1 sm:basis-0 sm:text-2xl">
                {template.title}
              </h1>
              <div className="flex flex-wrap gap-2">
                {teams.length > 1 && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setClosed(new Set(allClosed ? [] : teams.map((team) => team.id)))
                    }
                  >
                    {allClosed ? <ChevronsUpDownIcon /> : <ChevronsDownUpIcon />}
                    {allClosed ? "Expand all" : "Collapse all"}
                  </Button>
                )}
                <NameDialog
                  title="Edit template"
                  textLabel="Notes"
                  name={template.title}
                  text={template.notes ?? ""}
                  onSave={({ name, text }) =>
                    run(() => updateTemplate({ data: { templateId, title: name, notes: text } }), {
                      success: "Template saved",
                    })
                  }
                  trigger={
                    <Button variant="outline">
                      <PencilIcon />
                      Edit
                    </Button>
                  }
                />
                <ScheduleDialog templateId={templateId} schedule={template} />
                <Button
                  variant="outline"
                  disabled={duplicating.busy}
                  onClick={() =>
                    duplicating.apply(
                      async () => {
                        const result = await duplicateTemplate({ data: { templateId } })
                        if (result.ok && result.id) await open(result.id)
                        return result
                      },
                      {
                        success: "Template duplicated",
                        failure: "The template could not be duplicated",
                      },
                    )
                  }
                >
                  {duplicating.busy ? <Spinner /> : <CopyIcon />}
                  Duplicate
                </Button>
                <DeleteDialog
                  title={`Delete ${template.title}?`}
                  onDelete={() =>
                    run(
                      async () => {
                        const result = await deleteTemplate({ data: { templateId } })
                        // Leave before reloading, so this page does not show "not found".
                        if (result.ok) await navigate({ to: "/serving/templates" })
                        return result
                      },
                      { success: "Template deleted" },
                    )
                  }
                  trigger={
                    <Button variant="destructive">
                      <Trash2Icon />
                      Delete
                    </Button>
                  }
                >
                  Its teams and roles are deleted too. Past services keep their rosters.
                </DeleteDialog>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium">{scheduleText(template)}</p>
              {template.notes && (
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {template.notes}
                </p>
              )}
            </div>
          </header>

          {teams.length === 0 && (
            <EmptyPage icon={LayoutTemplateIcon} title="No teams yet">
              Add a team, such as a band or a welcome team, then its roles.
            </EmptyPage>
          )}
          <SortableTeams
            templateId={templateId}
            teams={teams}
            closed={closed}
            onClosedChange={setClosed}
          />
          <NameDialog
            title="New team"
            closeAtOnce
            textLabel="Description"
            onSave={({ name, text }) =>
              run(() => addTeam({ data: { templateId, name, description: text } }), {
                failure: `${name} could not be added`,
                roster: {
                  parentId: templateId,
                  change: { type: "addTeam", tempId: tempId(), name, description: text || null },
                },
              })
            }
            trigger={
              <Button className="self-start">
                <PlusIcon />
                Team
              </Button>
            }
          />
        </>
      )}
    </div>
  )
}
