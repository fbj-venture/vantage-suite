import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { LayoutTemplateIcon, PlusIcon } from "lucide-react"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Button } from "#/components/ui/button"
import { EmptyPage } from "../-components/empty-page"
import { SortableStack } from "../-components/sortable-stack"
import { NameDialog } from "../-components/template-dialogs"
import { createTemplate, reorderTemplates } from "../-components/templates.fn"
import { templatesOptions } from "../-components/templates.queries"
import { useTemplateChange } from "../-components/use-template-change"

export const Route = createFileRoute("/serving/templates/")({
  loader: ({ context }) => context.queryClient.query(templatesOptions),
  component: TemplatesPage,
})

function TemplatesPage() {
  const { data, isError } = useQuery(templatesOptions)
  const navigate = useNavigate()
  const { run, apply } = useTemplateChange()
  const queryClient = useQueryClient()

  function reorder(moved: NonNullable<typeof data>) {
    // Shown in the new order at once; reloading after the save puts it back if that fails.
    queryClient.setQueryData(templatesOptions.queryKey, moved)
    apply(() => reorderTemplates({ data: { templateIds: moved.map((template) => template.id) } }))
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb parent={{ label: "Serving", to: "/serving" }} current="Templates" />
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Templates</h1>
        <NameDialog
          title="New template"
          textLabel="Notes"
          onSave={async ({ name, text }) => {
            const { id } = await run(() => createTemplate({ data: { title: name, notes: text } }))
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
            {(template, handle) => (
              <div className="flex items-center gap-2 bg-background pr-3">
                <Link
                  to="/serving/templates/$templateId"
                  params={{ templateId: template.id }}
                  className="flex min-w-0 flex-1 flex-col p-4 outline-none hover:bg-accent focus-visible:bg-accent"
                >
                  <span className="font-medium">{template.title}</span>
                  {template.notes && (
                    <span className="truncate text-sm text-muted-foreground">{template.notes}</span>
                  )}
                </Link>
                {handle}
              </div>
            )}
          </SortableStack>
        </div>
      )}
    </div>
  )
}
