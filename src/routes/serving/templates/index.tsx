import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, getRouteApi, Link, useNavigate } from "@tanstack/react-router"
import { ChevronDownIcon, LayoutTemplateIcon, PlusIcon } from "lucide-react"
import { useState } from "react"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { SavingMark } from "#/components/spinner"
import { Button } from "#/components/ui/button"
import { canSchedule, defineServingPermissions } from "#/permissions/serving-permissions"
import { myPermissionsQuery } from "#/server/permissions.queries"
import { CreateServicesDialog } from "../-components/create-services-dialog"
import { EmptyPage } from "../-components/empty-page"
import { SortableStack } from "../-components/sortable-stack"
import { NameDialog } from "../-components/template-dialogs"
import { TemplateDetails } from "../-components/template-details"
import { createTemplate, reorderTemplates } from "../-components/templates.fn"
import { templatesOptions } from "../-components/templates.queries"
import { useServingChange } from "../-components/use-serving-change"

const layout = getRouteApi("/serving")

export const Route = createFileRoute("/serving/templates/")({
  loader: ({ context }) => context.queryClient.query(templatesOptions),
  component: TemplatesPage,
})

function TemplatesPage() {
  const { data, isError } = useQuery(templatesOptions)
  const navigate = useNavigate()
  const { run } = useServingChange()
  const reordering = useServingChange()
  const queryClient = useQueryClient()
  // Already loaded by the /serving layout.
  const user = layout.useLoaderData()
  const { data: permissions } = useQuery(myPermissionsQuery(user.id))
  const schedules = canSchedule(defineServingPermissions(permissions?.serving))

  // Templates start closed, and each loads its details when opened.
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  function toggle(id: string) {
    const next = new Set(opened)
    if (!next.delete(id)) next.add(id)
    setOpened(next)
  }

  function reorder(moved: NonNullable<typeof data>) {
    // Shown in the new order at once; reloading after the save puts it back if that fails.
    queryClient.setQueryData(templatesOptions.queryKey, moved)
    reordering.apply(
      () => reorderTemplates({ data: { templateIds: moved.map((template) => template.id) } }),
      {
        failure: "The templates could not be reordered",
      },
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent="/serving" current="Templates" />
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Templates</h1>
        <NameDialog
          title="New template"
          textLabel="Notes"
          onSave={async ({ name, text }) => {
            const { id } = await run(() => createTemplate({ data: { title: name, notes: text } }), {
              success: "Template created",
            })
            if (id) {
              await navigate({ to: "/serving/templates/$templateId", params: { templateId: id } })
            }
          }}
          trigger={
            <Button>
              <PlusIcon />
              New template
            </Button>
          }
        />
      </div>

      {isError ? (
        <p role="alert" className="text-sm text-destructive">
          The templates could not be loaded.
        </p>
      ) : !data ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : data.length === 0 ? (
        <EmptyPage icon={LayoutTemplateIcon} title="No templates yet">
          A template holds the teams and roles that services are made from.
        </EmptyPage>
      ) : (
        <div className="flex flex-col overflow-hidden rounded-md border [&>div+div]:border-t">
          <SortableStack
            id="templates"
            items={data}
            nameOf={(template) => template.title}
            onReorder={reorder}
          >
            {(template, handle) => {
              const open = opened.has(template.id)
              const detailsId = `template-${template.id}`
              return (
                <div className="bg-background">
                  <div className="flex items-center gap-1 pr-2 sm:gap-2 sm:pr-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="ml-1 sm:ml-2"
                      aria-expanded={open}
                      aria-controls={detailsId}
                      aria-label={`Details of ${template.title}`}
                      onClick={() => toggle(template.id)}
                    >
                      <ChevronDownIcon
                        className={`transition-transform ${open ? "" : "-rotate-90"}`}
                      />
                    </Button>
                    <Link
                      to="/serving/templates/$templateId"
                      params={{ templateId: template.id }}
                      className="flex min-w-0 flex-1 flex-col py-3 pr-1 pl-1 break-words sm:p-4 sm:pl-2 outline-none hover:bg-accent focus-visible:bg-accent"
                    >
                      <span className="font-bold">{template.title}</span>
                      {!open && template.notes && (
                        <span className="truncate text-sm text-muted-foreground">
                          {template.notes}
                        </span>
                      )}
                    </Link>
                    {schedules && (
                      <CreateServicesDialog templateId={template.id} title={template.title} />
                    )}
                    {reordering.busy ? <SavingMark /> : handle}
                  </div>
                  <div id={detailsId} hidden={!open} className="px-3 pb-3 sm:pr-4 sm:pb-4 sm:pl-13">
                    {open && <TemplateDetails templateId={template.id} />}
                  </div>
                </div>
              )
            }}
          </SortableStack>
        </div>
      )}
    </div>
  )
}
