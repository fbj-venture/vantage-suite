import { useQuery } from "@tanstack/react-query"
import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router"
import {
  BookOpenIcon,
  CalendarDaysIcon,
  CalendarOffIcon,
  LayoutTemplateIcon,
  ListOrderedIcon,
  UserCheckIcon,
} from "lucide-react"

import { AppBreadcrumb } from "#/components/app-breadcrumb"
import { Button } from "#/components/ui/button"
import { groupByMonth } from "#/lib/service-schedule"
import {
  canEditServices,
  canEditTemplates,
  canSchedule,
  defineServingPermissions,
} from "#/permissions/serving-permissions"
import { myPermissionsQuery } from "#/server/permissions.queries"
import { EmptyPage } from "./-components/empty-page"
import { ServiceLink } from "./-components/service-link"
import { ServiceMenu } from "./-components/service-menu"
import { upcomingServicesOptions } from "./-components/services.queries"

const layout = getRouteApi("/serving")

/** What is on: the next service, then the rest of the coming year by month. */
export const Route = createFileRoute("/serving/")({
  loader: ({ context }) => context.queryClient.query(upcomingServicesOptions),
  component: ServingDashboardPage,
})

function ServingDashboardPage() {
  const { data: services, isError } = useQuery(upcomingServicesOptions)
  const [next, ...later] = services ?? []
  // Already loaded by the /serving layout.
  const user = layout.useLoaderData()
  const { data: permissions } = useQuery(myPermissionsQuery(user.id))
  const ability = defineServingPermissions(permissions?.serving)
  const showTemplates = canEditTemplates(ability)
  const edits = canEditServices(ability)
  const schedules = canSchedule(ability)

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AppBreadcrumb current="Serving" />

      <nav aria-label="Serving pages" className="flex flex-wrap gap-3">
        <Button asChild variant="outline">
          <Link to="/serving/my-serving">
            <UserCheckIcon />
            My Serving
          </Link>
        </Button>
        {/* The pages for running services sit apart, on the right. */}
        <div className="ml-auto flex flex-wrap justify-end gap-3">
          {schedules && (
            <Button asChild variant="outline">
              <Link to="/serving/blockouts">
                <CalendarOffIcon />
                {/* The icon alone on a phone; the label is still read out. */}
                <span className="sr-only sm:not-sr-only">Blockout dates</span>
              </Link>
            </Button>
          )}
          {showTemplates && (
            <Button asChild variant="outline">
              <Link to="/serving/templates">
                <LayoutTemplateIcon />
                {/* The icon alone on a phone; the label is still read out. */}
                <span className="sr-only sm:not-sr-only">Templates</span>
              </Link>
            </Button>
          )}
          {edits && (
            <Button asChild variant="outline">
              <Link to="/serving/order-items">
                <ListOrderedIcon />
                {/* The icon alone on a phone; the label is still read out. */}
                <span className="sr-only sm:not-sr-only">Service Items</span>
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/serving/series">
              <BookOpenIcon />
              {/* The icon alone on a phone; the label is still read out. */}
              <span className="sr-only sm:not-sr-only">Sermon series</span>
            </Link>
          </Button>
        </div>
      </nav>

      {isError ? (
        <p role="alert" className="text-sm text-destructive">
          The services could not be loaded.
        </p>
      ) : services === undefined ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : !next ? (
        <EmptyPage icon={CalendarDaysIcon} title="No upcoming services">
          Services in the coming year will be listed here.
        </EmptyPage>
      ) : (
        <>
          <section className="flex flex-col gap-2">
            <h2 className="font-display text-sm font-semibold">Next service</h2>
            <ServiceLink
              service={next}
              featured
              actions={edits && <ServiceMenu service={next} canDuplicate={schedules} />}
            />
          </section>
          {groupByMonth(later).map((month) => (
            <section key={month.label} className="flex flex-col gap-2">
              <h2 className="font-display text-sm font-semibold">{month.label}</h2>
              <ul className="flex flex-col divide-y rounded-md border">
                {month.services.map((service) => (
                  <li key={service.id}>
                    <ServiceLink
                      service={service}
                      actions={edits && <ServiceMenu service={service} canDuplicate={schedules} />}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  )
}
