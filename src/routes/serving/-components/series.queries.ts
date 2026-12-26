import { queryOptions } from "@tanstack/react-query"

import { listSeries } from "./series.fn"

export const seriesOptions = queryOptions({
  queryKey: ["serving", "series"],
  queryFn: () => listSeries(),
  // Well inside the hour the image links last.
  staleTime: 60_000,
})
