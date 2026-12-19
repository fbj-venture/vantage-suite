import { useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { EyeIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "#/components/ui/button"
import { stopImpersonating } from "#/server/stop-impersonating"

/** Shown at the top of every page while an admin is signed in as someone else. */
export function ImpersonationBanner({ user }: { user: { name: string; email: string } }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function stop() {
    setPending(true)
    setError(null)
    try {
      const result = await stopImpersonating()
      if (!result.ok) {
        setError(result.error)
        return
      }
      // Nothing cached while signed in as the other person should outlive the swap back.
      queryClient.clear()
      await router.invalidate()
      await router.navigate({ to: "/admin" })
    } catch {
      setError("Could not stop impersonating.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-amber-500 px-4 py-2 text-sm font-medium text-black"
    >
      <span className="flex items-center gap-2">
        <EyeIcon className="size-4 shrink-0" />
        You are impersonating {user.name} ({user.email}).
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="border-black/40 bg-transparent text-black hover:bg-black/10"
        disabled={pending}
        onClick={() => void stop()}
      >
        {pending ? "Stopping…" : "Stop impersonating"}
      </Button>
      {error && <span role="alert">{error}</span>}
    </div>
  )
}
