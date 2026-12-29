import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
} from "@tanstack/react-table"

import { Link } from "@tanstack/react-router"
import { EmailLink, PhoneLink } from "#/components/contact-link"
import { fromList } from "#/lib/came-from"
import { Badge } from "#/components/ui/badge"
import {
  comparePeople,
  listName,
  type ListedPerson,
  type ListSearch,
  type NameStyle,
} from "#/lib/people-list"
import { formatPhoneNumber } from "#/lib/phone-format"
import { PersonThumbnail } from "../-components/person-thumbnail"

// Tinted badges. The theme has no warning colour, so that one is amber.
const SUCCESS = "border-success/50 bg-success/15 text-success-foreground"
const WARNING = "border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-400"

// Module scope so the references stay stable between renders.
export const features = tableFeatures({
  // Required by the global filter and the filtered row model.
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
})

const helper = createColumnHelper<typeof features, ListedPerson>()

const build = (style?: NameStyle, by?: ListSearch["sort"], canEdit?: boolean) =>
  helper.columns([
    // The cell works the name out itself, as the table keeps a row's values when the style changes.
    helper.accessor((person) => person.id, {
      id: "name",
      header: "Name",
      // Not necessarily by what the cell starts with.
      sortFn: (a, b) => comparePeople(a.original, b.original, style, by),
      cell: ({ row }) => (
        <span className="flex items-center gap-3">
          <PersonThumbnail thumbnail={row.original.photoThumbnail} />
          <span data-slot="person-name">{listName(row.original, style)}</span>
          {row.original.isChild && <Badge variant="outline">Child</Badge>}
        </span>
      ),
    }),
    helper.accessor((person) => person.households[0] ?? "", {
      id: "household",
      header: "Household",
      enableSorting: false,
      cell: ({ row: { original } }) => {
        const [name] = original.households
        if (!canEdit || !name || !original.householdId) return name
        return (
          <Link
            to="/people/households/$householdId/edit"
            params={{ householdId: original.householdId }}
            // Back to the list as it is now.
            search={fromList}
          >
            {name}
          </Link>
        )
      },
    }),
    helper.accessor((person) => (person.phone ? formatPhoneNumber(person.phone) : ""), {
      id: "phone",
      header: "Phone",
      enableSorting: false,
      cell: ({ row: { original } }) => original.phone && <PhoneLink number={original.phone} />,
    }),
    helper.accessor((person) => person.email ?? "", {
      id: "email",
      header: "Email",
      enableSorting: false,
      cell: ({ row: { original } }) => original.email && <EmailLink address={original.email} />,
    }),
    helper.display({
      id: "status",
      header: "Status",
      cell: ({ row: { original } }) => (
        <span className="flex flex-wrap gap-1">
          <Badge
            variant="outline"
            className={
              original.isActive ? SUCCESS : "border-transparent bg-muted text-muted-foreground"
            }
          >
            {original.isActive ? "Active" : "Inactive"}
          </Badge>
          <Badge variant="outline" className={original.isAttendee ? SUCCESS : WARNING}>
            {original.isAttendee ? "Attendee" : "Non-attendee"}
          </Badge>
        </span>
      ),
    }),
  ])

// Built once for each choice, so the references stay stable between renders.
const built = new Map<string, ReturnType<typeof build>>()
export function columnsFor(style?: NameStyle, by?: ListSearch["sort"], canEdit?: boolean) {
  const key = `${style} ${by} ${canEdit}`
  const columns = built.get(key) ?? build(style, by, canEdit)
  built.set(key, columns)
  return columns
}
