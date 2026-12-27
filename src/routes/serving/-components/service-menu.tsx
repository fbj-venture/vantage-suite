import { Link } from "@tanstack/react-router"
import { CalendarPlusIcon, EllipsisVerticalIcon, PencilIcon } from "lucide-react"
import { useRef, useState } from "react"

import { Button } from "#/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu"
import { formatServiceDate } from "#/lib/service-schedule"
import { CopyServiceDialog } from "./create-services-dialog"
import type { ServiceSummary } from "./services.fn"

/** What a scheduler can do with a service from the list. */
export function ServiceMenu({ service }: { service: ServiceSummary }) {
  const [copying, setCopying] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={trigger}
            variant="ghost"
            size="icon"
            className="mr-1 shrink-0"
            aria-label={`Actions for ${service.title}, ${formatServiceDate(service.startsAt)}`}
          >
            <EllipsisVerticalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link
              to="/serving/services/$serviceId"
              params={{ serviceId: service.id }}
              search={{ edit: true }}
            >
              <PencilIcon />
              Edit
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setCopying(true)}>
            <CalendarPlusIcon />
            Duplicate service
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CopyServiceDialog
        serviceId={service.id}
        title={service.title}
        open={copying}
        onOpenChange={setCopying}
        returnFocus={trigger}
      />
    </>
  )
}
