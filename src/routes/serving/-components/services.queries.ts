import { queryOptions } from "@tanstack/react-query"

import { getServiceDetail } from "./service-detail.fn"
import { listUpcomingServices } from "./services.fn"

export const upcomingServicesOptions = queryOptions({
  queryKey: ["serving", "services", "upcoming"],
  queryFn: () => listUpcomingServices(),
  staleTime: 60_000,
})

export const serviceOptions = (serviceId: string) =>
  queryOptions({
    queryKey: ["serving", "services", serviceId],
    queryFn: () => getServiceDetail({ data: { serviceId } }),
    staleTime: 60_000,
  })
