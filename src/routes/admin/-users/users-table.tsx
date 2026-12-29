import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, useNavigate } from "@tanstack/react-router"
import { useTable } from "@tanstack/react-table"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  SearchIcon,
} from "lucide-react"

import { toast } from "sonner"

import { Button } from "#/components/ui/button"
import { Input } from "#/components/ui/input"
import { TABLE_PAGE_SIZES, type TablePageSize } from "#/lib/preferences"
import { useTablePageSize } from "#/lib/use-preferences"
import { cn } from "#/lib/utils"
import { columns, features } from "./columns"
import { NewUserDialog } from "./new-user-dialog"
import { SortControl } from "./sort-control"
import { adminUsersQuery } from "./users.queries"

// Where each cell sits on a phone's card: cells wrap in this order, and a full-width one has a
// line to itself. The name shares the first line with the actions.
const CARD: Record<string, string> = {
  name: "max-sm:order-1 max-sm:min-w-0 max-sm:flex-1",
  actions: "max-sm:order-2",
  email: "max-sm:order-3 max-sm:basis-full max-sm:text-muted-foreground",
  role: "max-sm:order-4",
  emailVerified: "max-sm:order-4",
  active: "max-sm:order-4",
  apps: "max-sm:order-5 max-sm:basis-full",
  createdAt: "max-sm:order-6 max-sm:basis-full max-sm:text-muted-foreground",
}

// The admin layout's loader returns the signed-in admin.
const adminLayout = getRouteApi("/admin")

export function UsersTable() {
  const { data } = useSuspenseQuery(adminUsersQuery)
  const navigate = useNavigate()
  const admin = adminLayout.useLoaderData()
  // The size comes from the user's saved preferences, and is saved again whenever they change it.
  const [savedPageSize, saveTablePageSize] = useTablePageSize(admin.id, () =>
    toast.error("Your rows-per-page choice could not be saved."),
  )

  const table = useTable({
    features,
    columns,
    data,
    globalFilterFn: "includesString",
    initialState: {
      sorting: [{ id: "name", desc: false }],
      pagination: { pageIndex: 0, pageSize: savedPageSize },
    },
  })

  const { pageIndex, pageSize } = table.state.pagination
  const matching = table.getFilteredRowModel().rows.length
  const first = matching === 0 ? 0 : pageIndex * pageSize + 1
  const last = Math.min((pageIndex + 1) * pageSize, matching)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search name, email, role, status..."
            aria-label="Search users"
            className="pl-9"
            value={table.state.globalFilter ?? ""}
            onChange={(event) => table.setGlobalFilter(event.target.value)}
          />
        </div>
        <div className="flex items-center gap-4">
          <p className="text-sm text-muted-foreground">
            {matching === data.length
              ? `${data.length} users`
              : `${matching} of ${data.length} users`}
          </p>
          <NewUserDialog />
        </div>
      </div>

      <SortControl
        sort={table.state.sorting[0] ?? { id: "name", desc: false }}
        onChange={(sort) => table.setSorting([sort])}
      />

      {/* On a phone each row is a card of its own, and the headings go.
          overflow-x-auto is only a fallback: the table is w-full and its cells wrap, so it
          scrolls horizontally only when the viewport is genuinely too narrow for the columns. */}
      <div className="overflow-x-auto rounded-lg border bg-card/50 max-sm:border-0 max-sm:bg-transparent">
        <table className="w-full text-left text-sm max-sm:block">
          <thead className="border-b bg-muted/50 max-sm:hidden">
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
              <tr className="max-sm:block">
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-muted-foreground max-sm:block"
                >
                  No users match your search.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="cursor-pointer border-b last:border-b-0 hover:bg-accent/40 max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-2 max-sm:gap-y-1.5 max-sm:rounded-lg max-sm:border max-sm:bg-card max-sm:p-3 max-sm:last:border-b"
                  onClick={(event) => {
                    // Menus render in a portal, but React still bubbles their clicks to this row.
                    // Only react to clicks on the row's own DOM.
                    if (!event.currentTarget.contains(event.target as Node)) return
                    // Let real links and controls (the name link, checkboxes) do their own thing,
                    // and don't navigate when the user was selecting text.
                    if ((event.target as HTMLElement).closest("a, button, input, select")) return
                    if (window.getSelection()?.toString()) return
                    void navigate({
                      to: "/admin/users/$userId",
                      params: { userId: row.original.id },
                    })
                  }}
                >
                  {row.getAllCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={cn(
                        "px-4 py-2.5 align-middle [overflow-wrap:anywhere] max-sm:p-0",
                        CARD[cell.column.id],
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
