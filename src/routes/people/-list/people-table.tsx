import { useNavigate } from "@tanstack/react-router"
import { functionalUpdate, useTable } from "@tanstack/react-table"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SearchIcon,
} from "lucide-react"

import { Button } from "#/components/ui/button"
import { Input } from "#/components/ui/input"
import { fromList } from "#/lib/came-from"
import { matchesList, type ListedPerson, type ListSearch, type NameStyle } from "#/lib/people-list"
import { TABLE_PAGE_SIZES, type TablePageSize } from "#/lib/preferences"
import { cn } from "#/lib/utils"
import { columnsFor, features } from "./columns"
import { ExportDialog } from "./export-dialog"

const SELECT = "h-9 rounded-md border bg-transparent px-2 text-sm text-foreground"

function Filter<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: V
  options: [V, string][]
  onChange: (value: V) => void
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value as V)} className={SELECT}>
        {options.map(([option, text]) => (
          <option key={option} value={option} className="bg-popover">
            {text}
          </option>
        ))}
      </select>
    </label>
  )
}

/** The people list: search box, filters and a page of rows, cards on a phone. */
export function PeopleTable({
  people,
  search,
  nameStyle,
  onNameStyle,
  pageSize,
  canEdit,
  onChange,
  onPageSize,
}: {
  people: ListedPerson[]
  search: ListSearch
  nameStyle: NameStyle | undefined
  onNameStyle: (style: NameStyle | undefined) => void
  pageSize: TablePageSize
  canEdit: boolean
  onChange: (change: ListSearch) => void
  onPageSize: (size: TablePageSize) => void
}) {
  const navigate = useNavigate()
  const columns = columnsFor(nameStyle, search.sort, canEdit)
  const matching = people.filter((person) => matchesList(person, search)).length
  const pages = Math.max(1, Math.ceil(matching / pageSize))
  const page = Math.min(search.page ?? 1, pages)
  // Editors go straight to editing, others to the details.
  const open = (personId: string) =>
    void navigate({
      to: canEdit ? "/people/$personId/edit" : "/people/$personId",
      params: { personId },
      search: fromList(search),
    })
  // Any change to what is listed goes back to the first page.
  const filter = (change: ListSearch) => onChange({ ...change, page: undefined })

  // The address holds the table's state, so each slice is read from it and written back to it.
  const sorting = [{ id: "name", desc: search.dir === "desc" }]
  const pagination = { pageIndex: page - 1, pageSize }
  const table = useTable({
    features,
    columns,
    data: people,
    state: { sorting, pagination, globalFilter: { ...search, nameStyle } },
    onSortingChange: (updater) =>
      filter({ dir: functionalUpdate(updater, sorting)[0]?.desc ? "desc" : undefined }),
    onPaginationChange: (updater) =>
      onChange({ page: functionalUpdate(updater, pagination).pageIndex + 1 }),
    // Otherwise a change of data or filter would rewrite the page in the address.
    autoResetPageIndex: false,
    enableSortingRemoval: false,
    getColumnCanGlobalFilter: () => true,
    globalFilterFn: (row, _column, value: ListSearch) => matchesList(row.original, value),
  })

  const SortIcon = search.dir === "desc" ? ArrowDownIcon : ArrowUpIcon
  const sortButton = (
    <button
      type="button"
      onClick={() => table.getColumn("name")?.toggleSorting()}
      className="flex items-center gap-1.5 rounded px-1 py-0.5 font-medium hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      Name
      <SortIcon className="size-3.5" />
      <span className="sr-only">{search.dir === "desc" ? "Z to A" : "A to Z"}</span>
    </button>
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search name, household, phone, email..."
            aria-label="Search people"
            className="pl-9"
            value={search.q ?? ""}
            onChange={(event) => filter({ q: event.target.value })}
          />
        </div>
        <Filter
          label="Active"
          value={search.active ?? "active"}
          options={[
            ["active", "Active"],
            ["inactive", "Inactive"],
            ["all", "All"],
          ]}
          onChange={(value) => filter({ active: value === "active" ? undefined : value })}
        />
        <Filter
          label="Attendance"
          value={search.attendance ?? "attendees"}
          options={[
            ["attendees", "Attendees"],
            ["non-attendees", "Non-attendees"],
            ["all", "All"],
          ]}
          onChange={(value) => filter({ attendance: value === "attendees" ? undefined : value })}
        />
        <Filter
          label="Sort by"
          value={search.sort ?? "surname"}
          options={[
            ["surname", "Surname"],
            ["given", "First name"],
          ]}
          onChange={(value) => filter({ sort: value === "surname" ? undefined : value })}
        />
        <Filter
          label="Name as"
          value={nameStyle ?? "nickname"}
          options={[
            ["nickname", "Nickname (or first name) and surname"],
            ["full", 'First name "Nickname" Surname'],
            ["last-first", "Surname, First name"],
          ]}
          onChange={(value) => onNameStyle(value === "nickname" ? undefined : value)}
        />
        <div className="ml-auto flex items-center gap-3">
          <p className="text-sm text-muted-foreground">
            {matching === people.length
              ? `${people.length} people`
              : `${matching} of ${people.length} people`}
          </p>
          <ExportDialog />
        </div>
      </div>

      {/* The headings go on a phone, so the sort button moves here. */}
      <div className="text-sm sm:hidden">{sortButton}</div>

      <div className="overflow-x-auto rounded-lg border bg-card/50 max-sm:border-0 max-sm:bg-transparent">
        <table className="w-full text-left text-sm max-sm:block">
          <thead className="border-b bg-muted/50 max-sm:hidden">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted()
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined
                      }
                      className="px-4 py-2.5 font-medium"
                    >
                      {header.column.id === "name" ? (
                        sortButton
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
              <tr className="max-sm:block">
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-muted-foreground max-sm:block"
                >
                  {people.length === 0 ? "There are no people yet." : "No people match."}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  // The whole row is the control, so it takes focus and Enter too.
                  tabIndex={0}
                  className="cursor-pointer border-b outline-none last:border-b-0 hover:bg-accent/40 focus-visible:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset max-sm:flex max-sm:flex-col max-sm:gap-1.5 max-sm:rounded-lg max-sm:border max-sm:bg-card max-sm:p-3 max-sm:last:border-b"
                  onClick={(event) => {
                    // A phone or email link does its own thing, and selecting text is not a click.
                    if ((event.target as HTMLElement).closest("a")) return
                    if (!window.getSelection()?.toString()) open(row.original.id)
                  }}
                  onKeyDown={(event) => {
                    // Not Enter on a link inside the row.
                    if (event.key === "Enter" && event.target === event.currentTarget) {
                      open(row.original.id)
                    }
                  }}
                >
                  {row.getAllCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={cn(
                        "px-4 py-2 [overflow-wrap:anywhere] max-sm:p-0",
                        cell.column.id === "phone" && "whitespace-nowrap",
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
            onChange={(event) => onPageSize(Number(event.target.value) as TablePageSize)}
            className={SELECT}
          >
            {TABLE_PAGE_SIZES.map((size) => (
              <option key={size} value={size} className="bg-popover">
                {size}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous page"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            <ChevronLeftIcon />
          </Button>
          <span className="text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next page"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      </div>
    </div>
  )
}
