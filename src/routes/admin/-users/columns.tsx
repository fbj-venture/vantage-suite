import { Link } from "@tanstack/react-router"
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
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
} from "@tanstack/react-table"

import { Badge } from "#/components/ui/badge"
import { appBadgeClass } from "./app-colours"
import { RowActions } from "./row-actions"
import type { AdminUser } from "./users.fn"

// Module scope so the references stay stable between renders.
export const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
})

const helper = createColumnHelper<typeof features, AdminUser>()

const isBanned = (user: AdminUser) =>
  user.banned === true && (user.banExpires === null || user.banExpires.getTime() > Date.now())

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" })
const formatDate = (value: Date | null | undefined) => (value ? dateFormat.format(value) : "")

export const columns = helper.columns([
  helper.accessor("name", {
    header: "Name",
    sortFn: "text",
    // The real link: keyboard and screen-reader users reach the edit page through it, and the
    // rest of the row forwards clicks to the same place (see users-table.tsx).
    cell: ({ row, getValue }) => (
      <Link
        to="/admin/users/$userId"
        params={{ userId: row.original.id }}
        className="font-medium text-foreground no-underline hover:underline"
      >
        {getValue()}
      </Link>
    ),
  }),
  helper.accessor("email", { header: "Email", sortFn: "text" }),
  helper.accessor((row) => row.role ?? "user", {
    id: "role",
    header: "Role",
    sortFn: "text",
    cell: (info) => <Badge variant="secondary">{info.getValue()}</Badge>,
  }),
  helper.accessor((row) => (row.emailVerified ? "Verified" : "Unverified"), {
    id: "emailVerified",
    header: "Verification",
    sortFn: "text",
    cell: (info) => (
      <Badge variant={info.getValue() === "Verified" ? "outline" : "secondary"}>
        {info.getValue()}
      </Badge>
    ),
  }),
  // Text value so it sorts and searches ("people" finds everyone with People access).
  helper.accessor((row) => row.apps.join(", "), {
    id: "apps",
    header: "Applications",
    sortFn: "text",
    cell: ({ row }) =>
      row.original.apps.length === 0 ? (
        <span className="text-muted-foreground">None</span>
      ) : (
        <div className="flex flex-wrap gap-1">
          {row.original.apps.map((app) => (
            <Badge key={app} className={appBadgeClass(app)}>
              {app}
            </Badge>
          ))}
        </div>
      ),
  }),
  // True while a ban is in force: flagged banned, and either permanent or not yet expired.
  helper.accessor((row) => isBanned(row), {
    id: "banned",
    header: "Banned",
    sortFn: "basic",
    // Display-only: not focusable and ignores clicks, so it can never be toggled.
    cell: ({ row, getValue }) => (
      <input
        type="checkbox"
        checked={getValue()}
        readOnly
        tabIndex={-1}
        aria-label={`${row.original.name} is ${getValue() ? "banned" : "not banned"}`}
        className="pointer-events-none size-4 accent-destructive"
      />
    ),
  }),
  helper.accessor("createdAt", {
    header: "Created",
    sortFn: "datetime",
    cell: (info) => formatDate(info.getValue()),
  }),
  // Not data, so it can't be sorted or searched. Always the last column.
  helper.display({
    id: "actions",
    // No visible heading, but screen readers still get a name for the column.
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => <RowActions user={row.original} />,
  }),
])
