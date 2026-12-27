import { useQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  ExternalLinkIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "#/components/ui/button"
import { Input } from "#/components/ui/input"
import { TABLE_PAGE_SIZES, type TablePageSize } from "#/lib/preferences"
import { useTablePageSize } from "#/lib/use-preferences"
import { cn } from "#/lib/utils"
import { deleteSong, type listSongs } from "./order.fn"
import { songsOptions } from "./order.queries"
import { SongDialog } from "./song-dialog"
import { DeleteDialog } from "./template-dialogs"
import { useServingChange } from "./use-serving-change"

// The serving layout's loader returns the signed-in user.
const layout = getRouteApi("/serving")

type Song = Awaited<ReturnType<typeof listSongs>>[number]

// Module scope so the references stay stable between renders.
const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic, text: sortFn_text },
})

const column = createColumnHelper<typeof features, Song>()

const columns = column.columns([
  column.accessor("title", {
    header: "Title",
    cell: ({ row: { original: song } }) =>
      song.url ? (
        <a
          href={song.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium underline underline-offset-2"
        >
          {song.title}
          <ExternalLinkIcon className="size-3.5 shrink-0" />
        </a>
      ) : (
        <span className="font-medium">{song.title}</span>
      ),
  }),
  column.accessor((song) => song.author ?? "", { id: "author", header: "Author" }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => <SongActions song={row.original} />,
  }),
])

function SongActions({ song }: { song: Song }) {
  const { run } = useServingChange()
  return (
    <div className="flex justify-end gap-1 max-sm:-mt-1 max-sm:[&_button]:size-7">
      <SongDialog
        song={song}
        trigger={
          <Button variant="ghost" size="icon" aria-label={`Edit ${song.title}`}>
            <PencilIcon />
          </Button>
        }
      />
      <DeleteDialog
        title={`Delete ${song.title}?`}
        onDelete={() =>
          run(() => deleteSong({ data: { songId: song.id } }), { success: "Song deleted" })
        }
        trigger={
          <Button
            variant="ghost"
            size="icon"
            disabled={song.used}
            title={song.used ? "On an order of service" : undefined}
            aria-label={`Delete ${song.title}${song.used ? " (in use)" : ""}`}
          >
            <Trash2Icon />
          </Button>
        }
      >
        It is removed from the library.
      </DeleteDialog>
    </div>
  )
}

const NONE: Song[] = []

/** The song library: searched, sorted and paged. */
export function SongsTable() {
  const { data = NONE, isError } = useQuery(songsOptions)
  const user = layout.useLoaderData()
  // The size comes from the user's saved preferences, and is saved again whenever they change it.
  const [savedPageSize, saveTablePageSize] = useTablePageSize(user.id, () =>
    toast.error("Your rows-per-page choice could not be saved."),
  )

  const table = useTable({
    features,
    columns,
    data,
    globalFilterFn: "includesString",
    initialState: {
      sorting: [{ id: "title", desc: false }],
      pagination: { pageIndex: 0, pageSize: savedPageSize },
    },
  })

  const { pageIndex, pageSize } = table.state.pagination
  const matching = table.getFilteredRowModel().rows.length
  const first = matching === 0 ? 0 : pageIndex * pageSize + 1
  const last = Math.min((pageIndex + 1) * pageSize, matching)

  if (isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        The songs could not be loaded.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search title or author..."
            aria-label="Search songs"
            className="pl-9"
            value={table.state.globalFilter ?? ""}
            onChange={(event) => table.setGlobalFilter(event.target.value)}
          />
        </div>
        <SongDialog
          trigger={
            <Button>
              <PlusIcon />
              Song
            </Button>
          }
        />
      </div>

      {/* overflow-x-auto is only a fallback: the table is w-full and its cells wrap, so it
          scrolls horizontally only when the viewport is genuinely too narrow for the columns. */}
      <div className="overflow-x-auto">
        {/* Each row is a card of its own, so the cells draw its edges. On a phone the cells stack
            inside the card, and the headings go. */}
        <table className="max-sm:block w-full border-separate border-spacing-x-0 border-spacing-y-2 text-left text-sm">
          <thead className="max-sm:hidden">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted()
                  const Icon =
                    sorted === "asc"
                      ? ArrowUpIcon
                      : sorted === "desc"
                        ? ArrowDownIcon
                        : ArrowUpDownIcon
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"
                      }
                      className="px-4 py-2.5 font-medium whitespace-nowrap"
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="-ml-1 flex items-center gap-1.5 rounded px-1 py-0.5 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                        >
                          <table.FlexRender header={header} />
                          <Icon className={cn("size-3.5", !sorted && "text-muted-foreground")} />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody className="max-sm:flex max-sm:flex-col max-sm:gap-2">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  {data.length === 0 ? "No songs yet." : "No songs match your search."}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="max-sm:flex max-sm:flex-col max-sm:rounded-lg max-sm:border max-sm:bg-card max-sm:px-3 max-sm:py-1.5"
                >
                  {row.getAllCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={cn(
                        "border-y bg-card px-4 py-3 align-middle [overflow-wrap:anywhere] first:rounded-l-lg first:border-l last:rounded-r-lg last:border-r",
                        "max-sm:block max-sm:border-0! max-sm:bg-transparent max-sm:p-0 max-sm:leading-tight",
                        cell.column.id === "author" && "max-sm:text-muted-foreground",
                      )}
                    >
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <label className="flex items-center gap-2 text-muted-foreground">
          Rows per page
          <select
            value={pageSize}
            onChange={(event) => {
              const size = Number(event.target.value) as TablePageSize
              table.setPageSize(size)
              saveTablePageSize(size)
            }}
            className="h-8 rounded-md border bg-transparent px-2 text-foreground"
          >
            {TABLE_PAGE_SIZES.map((size) => (
              <option key={size} value={size} className="bg-popover">
                {size}
              </option>
            ))}
          </select>
        </label>

        <p className="text-muted-foreground">
          {first}-{last} of {matching}
        </p>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="First page"
            onClick={() => table.firstPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronsLeftIcon />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous page"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeftIcon />
          </Button>
          <span className="px-2 text-muted-foreground">
            Page {matching === 0 ? 0 : pageIndex + 1} of {table.getPageCount()}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next page"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <ChevronRightIcon />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Last page"
            onClick={() => table.lastPage()}
            disabled={!table.getCanNextPage()}
          >
            <ChevronsRightIcon />
          </Button>
        </div>
      </div>
    </div>
  )
}
