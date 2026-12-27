import { queryOptions } from "@tanstack/react-query"

import { getOrderOfService, listItemKinds, listSongs, searchSongs } from "./order.fn"

export const orderOptions = (serviceId: string) =>
  queryOptions({
    queryKey: ["serving", "order", serviceId],
    queryFn: () => getOrderOfService({ data: { serviceId } }),
  })

export const itemKindsOptions = queryOptions({
  queryKey: ["serving", "item-kinds"],
  queryFn: () => listItemKinds(),
})

export const songsOptions = queryOptions({
  queryKey: ["serving", "songs"],
  queryFn: () => listSongs(),
})

export const songSearchOptions = (text: string) =>
  queryOptions({
    queryKey: ["serving", "song-search", text],
    queryFn: () => searchSongs({ data: { text } }),
  })
