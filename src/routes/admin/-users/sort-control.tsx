import { ArrowDownIcon, ArrowUpIcon } from "lucide-react"

import { Button } from "#/components/ui/button"

/** The sortable columns, by id. */
const SORTS = {
  name: "Name",
  email: "Email",
  role: "Role",
  emailVerified: "Verification",
  apps: "Applications",
  active: "Active",
  createdAt: "Created",
}

/** Sorting for phones, where the cards have no column headings to press. */
export function SortControl({
  sort,
  onChange,
}: {
  sort: { id: string; desc: boolean }
  onChange: (sort: { id: string; desc: boolean }) => void
}) {
  return (
    <div className="flex items-center gap-2 text-sm sm:hidden">
      <label className="flex items-center gap-2 text-muted-foreground">
        Sort by
        <select
          value={sort.id}
          onChange={(event) => onChange({ id: event.target.value, desc: sort.desc })}
          className="h-8 rounded-md border bg-transparent px-2 text-foreground"
        >
          {Object.entries(SORTS).map(([id, label]) => (
            <option key={id} value={id} className="bg-popover">
              {label}
            </option>
          ))}
        </select>
      </label>
      <Button variant="outline" size="sm" onClick={() => onChange({ ...sort, desc: !sort.desc })}>
        {sort.desc ? <ArrowDownIcon /> : <ArrowUpIcon />}
        {sort.desc ? "Descending" : "Ascending"}
      </Button>
    </div>
  )
}
