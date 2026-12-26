import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import * as v from "valibot"

import { formatServiceDate } from "#/lib/service-schedule"
import { ComingSoon } from "../-components/coming-soon"
import { serviceOptions } from "../-components/services.queries"

const IdSchema = v.pipe(v.string(), v.uuid())

export const Route = createFileRoute("/serving/services/$serviceId")({
  // A malformed id cannot be a service, so skip it.
  loader: ({ context, params }) =>
    v.is(IdSchema, params.serviceId)
      ? context.queryClient.query(serviceOptions(params.serviceId))
      : null,
  component: ServicePage,
})

function ServicePage() {
  const { serviceId } = Route.useParams()
  const validId = v.is(IdSchema, serviceId)
  const { data: service } = useQuery({ ...serviceOptions(serviceId), enabled: validId })

  if (!validId || service === null) return <ComingSoon title="Service not found" />
  return (
    <ComingSoon title={service?.title ?? "Service"}>
      {service && (
        <p className="text-sm text-muted-foreground">{formatServiceDate(service.startsAt)}</p>
      )}
    </ComingSoon>
  )
}
