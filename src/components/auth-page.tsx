import { Link } from "@tanstack/react-router"

/** The plain centred page used by the sign-in side routes (forgot / reset password). */
export function AuthPage({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <div className="entry-theme flex min-h-svh flex-col gap-4 p-6 md:p-10">
      <Link to="/" className="flex items-center gap-2 font-medium">
        <img src="/vantage-icon.svg" alt="" className="size-8" />
        <span className="pt-2 text-blue-600 hover:text-blue-500">Venture Vantage</span>
      </Link>
      <div className="flex flex-1 items-center justify-center">
        <div className="flex w-full max-w-xs flex-col gap-6">
          <div className="flex flex-col items-center gap-1 text-center">
            <h1 className="mb-4 text-4xl font-bold text-blue-600">{title}</h1>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
