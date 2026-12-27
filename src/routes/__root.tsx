import { TanStackDevtools } from "@tanstack/react-devtools"
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from "@tanstack/react-router"
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools"

import { themeInitScript } from "#/components/theme-switcher"
import { ImpersonationBanner } from "#/components/impersonation-banner"
import { Toaster } from "#/components/ui/sonner"
import { getSessionUser } from "#/server/session"
import TanStackQueryDevtools from "../integrations/tanstack-query/devtools"

import appCss from "../styles.css?url"

import type { QueryClient } from "@tanstack/react-query"

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "Vantage Suite",
      },
    ],
    links: [
      {
        rel: "icon",
        href: "/favicon.ico",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
    // Sets the theme class before first paint, so there is no flash on load.
    scripts: [{ children: themeInitScript }],
  }),
  // The root stays matched, so navigating does not rerun this. Whatever changes the session must
  // call router.invalidate() for the impersonation banner to appear or disappear.
  loader: async () => {
    const user = await getSessionUser()
    return { impersonating: user?.impersonatedBy ? { name: user.name, email: user.email } : null }
  },
  component: RootComponent,
  shellComponent: RootDocument,
})

function RootComponent() {
  const { impersonating } = Route.useLoaderData()
  return (
    <>
      {impersonating && <ImpersonationBanner user={impersonating} />}
      <Outlet />
    </>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // The init script adds the "dark" class before hydration, so the server markup differs by design.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Toaster position="bottom-right" />
        <TanStackDevtools
          config={{
            position: "bottom-right",
          }}
          plugins={[
            {
              name: "Tanstack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
            TanStackQueryDevtools,
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
