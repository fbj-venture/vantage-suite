import { createFileRoute } from "@tanstack/react-router"
import { UserCheckIcon } from "lucide-react"

import { ComingSoon } from "./-components/coming-soon"

export const Route = createFileRoute("/serving/my-serving")({
  component: () => <ComingSoon title="My Serving" icon={UserCheckIcon} />,
})
