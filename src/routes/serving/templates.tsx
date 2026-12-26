import { createFileRoute } from "@tanstack/react-router"
import { LayoutTemplateIcon } from "lucide-react"

import { ComingSoon } from "./-components/coming-soon"

export const Route = createFileRoute("/serving/templates")({
  component: () => <ComingSoon title="Templates" icon={LayoutTemplateIcon} />,
})
