import { Link } from "@tanstack/react-router"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "#/components/ui/button"
import { formatServiceDate, formatShortDate } from "#/lib/service-schedule"

type Step = { id: string; title: string; startsAt: Date } | null

/** To the service before and after this one, staying in edit mode when in it. */
export function ServiceSteps({
  previous,
  next,
  edit,
}: {
  previous: Step
  next: Step
  edit: boolean
}) {
  return (
    <div className="flex gap-1">
      <StepButton to={previous} edit={edit} name="Previous">
        <ChevronLeftIcon />
        {previous && formatShortDate(previous.startsAt)}
      </StepButton>
      <StepButton to={next} edit={edit} name="Next">
        {next && formatShortDate(next.startsAt)}
        <ChevronRightIcon />
      </StepButton>
    </div>
  )
}

function StepButton({
  to,
  edit,
  name,
  children,
}: {
  to: Step
  edit: boolean
  name: string
  children: React.ReactNode
}) {
  if (!to) {
    return (
      <Button variant="outline" disabled aria-label={`No ${name.toLowerCase()} service`}>
        {children}
      </Button>
    )
  }
  const label = `${name} service: ${formatServiceDate(to.startsAt)}, ${to.title}`

  return (
    <Button asChild variant="outline">
      <Link
        to="/serving/services/$serviceId"
        params={{ serviceId: to.id }}
        search={edit ? { edit: true } : {}}
        aria-label={label}
        title={label}
      >
        {children}
      </Link>
    </Button>
  )
}
