import { createFileRoute, redirect, useRouter } from "@tanstack/react-router"
import { useState } from "react"

import { AuthPage } from "#/components/auth-page"
import { Button } from "#/components/ui/button"
import { checkNotice, continueNotice, resendNotice } from "#/server/notice.fn"
import { signOut } from "#/server/session"

// The one-off link in a serving notification: /notice?token=...
export const Route = createFileRoute("/notice")({
  head: () => ({ meta: [{ title: "Your serving | Vantage Suite" }] }),
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" ? search.token : "",
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    if (!deps.token || deps.token.length > 100) {
      return { state: "unknown" as const, signedInAs: null }
    }
    const found = await checkNotice({ data: deps })
    // Already signed in as them: nothing to ask.
    if (found.state === "mine") throw redirect({ to: "/serving/my-serving", replace: true })
    return found
  },
  component: Notice,
})

const BUTTON = "bg-blue-800 text-blue-50 hover:bg-blue-700"

function Notice() {
  const { token } = Route.useSearch()
  const { state, signedInAs } = Route.useLoaderData()
  const router = useRouter()
  const [spent, setSpent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setMessage(null)
    try {
      await action()
    } catch {
      setMessage("Something went wrong. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  const carryOn = () =>
    run(async () => {
      const next = await continueNotice({ data: { token } })
      if (next.to === "stale") setSpent(true)
      else if (next.to === "sign-in") {
        // Someone else's session would show their serving instead.
        if (signedInAs) await signOut()
        await router.navigate({ to: "/", search: { next: "my-serving" } })
      } else {
        await router.navigate({
          to: "/reset-password",
          search: { token: next.token, next: "my-serving" },
        })
      }
    })

  const sendAnother = () =>
    run(async () => {
      const result = await resendNotice({ data: { token } })
      setMessage(result.ok ? "We have emailed you a new link." : result.error)
    })

  if (state === "unknown") {
    return (
      <AuthPage title="Link not valid">
        <p className="text-center text-sm text-muted-foreground">
          Check that you opened the whole link from your email.
        </p>
      </AuthPage>
    )
  }

  const stale = spent || state === "stale"
  return (
    <AuthPage
      title={stale ? "Link used or expired" : "Your serving"}
      description={
        stale
          ? "Each link works once. We can email you a new one."
          : signedInAs
            ? `This link is for someone else. Continuing signs out ${signedInAs}.`
            : "Continue to see when you are serving, and accept or decline."
      }
    >
      <Button
        className={BUTTON}
        disabled={busy}
        onClick={() => void (stale ? sendAnother : carryOn)()}
      >
        {busy ? "One moment…" : stale ? "Email me a new link" : "Continue"}
      </Button>
      {message && (
        <p role="status" className="text-center text-sm text-muted-foreground">
          {message}
        </p>
      )}
    </AuthPage>
  )
}
