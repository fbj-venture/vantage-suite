import { Link } from "@tanstack/react-router"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "#/components/ui/button"
import { formatServiceDate } from "#/lib/service-schedule"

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
      <StepButton to={previous} edit={edit} name="Previous" icon={<ChevronLeftIcon />} />
      <StepButton to={next} edit={edit} name="Next" icon={<ChevronRightIcon />} />
    </div>
  )
}

function StepButton({
  to,
  edit,
  name,
  icon,
}: {
  to: Step
  edit: boolean
  name: string
  icon: React.ReactNode
}) {
  if (!to) {
    return (
      <Button
        variant="outline"
        size="icon"
        disabled
        aria-label={`No ${name.toLowerCase()} service`}
      >
        {icon}
      </Button>
    )
  }
  const label = `${name} service: ${formatServiceDate(to.startsAt)}, ${to.title}`

  return (
    <Button asChild variant="outline" size="icon">
      <Link
        to="/serving/services/$serviceId"
        params={{ serviceId: to.id }}
        search={edit ? { edit: true } : {}}
        aria-label={label}
        title={label}
      >
        {icon}
      </Link>
    </Button>
  )
}
