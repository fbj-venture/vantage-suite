import { LoginForm } from "#/components/login-form.tsx"
import { createFileRoute, Link, redirect } from "@tanstack/react-router"
import { isUserSignedIn } from "../permissions/app-access"

export const Route = createFileRoute("/")({
  // Where to go after signing in; only the places named here.
  validateSearch: (search: Record<string, unknown>): { next?: "my-serving" } =>
    search.next === "my-serving" ? { next: "my-serving" } : {},
  // Already signed in: skip the login page.
  beforeLoad: async ({ search }) => {
    const outcome = await isUserSignedIn()
    outcome.match().with("Success", () => {
      throw redirect({ to: search.next ? "/serving/my-serving" : "/dashboard" })
    })
  },
  component: Home,
})

function Home() {
  return (
    <div className="entry-theme grid min-h-svh lg:grid-cols-5">
      <div className="flex flex-col gap-4 p-6 md:p-10 lg:col-span-2">
        <div className="flex justify-center gap-2 md:justify-start">
          <Link to="/" className="flex items-center gap-2 font-medium ">
            <img src="/vantage-icon.svg" alt="" className="size-8" />
            <p className="pt-2 text-blue-600 hover:text-blue-500">Venture Vantage</p>
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <LoginForm />
          </div>
        </div>
      </div>
      <div className="relative hidden bg-muted lg:block lg:col-span-3">
        <img src="/login-art.svg" alt="" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    </div>
  )
}
