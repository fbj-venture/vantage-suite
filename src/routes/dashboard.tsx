import { UserMenu } from "#/components/user-menu"
import { DASHBOARD_ORDER_MAX } from "#/lib/preferences"
import { usePreferences, useSavePreferences } from "#/lib/use-preferences"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { createFileRoute, Link, redirect } from "@tanstack/react-router"
import {
  CalendarDaysIcon,
  ChevronRightIcon,
  GripVerticalIcon,
  HandHeartIcon,
  HeartHandshakeIcon,
  LockIcon,
  UserRoundCogIcon,
  UsersIcon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react"
import { useEffect } from "react"
import { toast } from "sonner"
import { getUserApps, isUserSignedIn } from "../permissions/app-access"
import { soleApp } from "../permissions/sole-app"
import { myPermissionsQuery } from "#/server/permissions.queries"

// Each app is a card in a wrapping row: 1 across on a phone, 2 on a portrait tablet (md, 768px)
// and 3 on a desktop (lg, 1024px). The basis subtracts the gaps (gap-8 = 2rem) so rows fill exactly.
const CARD_WRAPPER =
  "relative flex min-w-0 basis-full md:basis-[calc((100%-2rem)/2)] lg:basis-[calc((100%-4rem)/3)]"
// Taller, stacked card: icon, then the title with its chevron at the right of the same line,
// then the description.
const CARD = "min-h-40 min-w-0 w-full flex-col flex-nowrap items-start"

// From desktop width (lg) up, the text and icon grow with the window instead of staying at the
// small default; phone and tablet keep the defaults. clamp(min, preferred, max): the preferred
// value rises with the viewport width (vw) and is held between the min and max.
const CARD_ICON_BOX = "lg:size-[clamp(2rem,1rem+1.9vw,3.25rem)]"
const CARD_ICON = "size-5 lg:size-[clamp(1.25rem,0.6rem+1.2vw,2rem)]"
// Titles are about 1.75x the description on desktop (1.4x on tablet and phone), so they stand out.
const CARD_TITLE = "text-xl lg:text-[clamp(1.75rem,0.875rem+0.96vw,2rem)] leading-tight break-words"
const CARD_CHEVRON = "size-5 shrink-0 lg:size-[clamp(1.5rem,0.8rem+1.2vw,2rem)]"
const CARD_DESCRIPTION = "lg:text-[clamp(1rem,0.5rem+0.55vw,1.25rem)] lg:line-clamp-4"

// The cards on the dashboard, in their default order. Colour classes are written out in full so
// Tailwind can see them (text colour, and the border and background tint shown on hover).
// TODO: the descriptions below are placeholders; fill them in.
const APPS: {
  key: "admin" | "people" | "serving" | "groups" | "shepherding" | "calendar"
  to: "/admin" | "/people" | "/serving" | "/groups" | "/shepherding" | "/calendar"
  title: string
  description: string
  icon: LucideIcon
  colour: string
  hover: string
}[] = [
  {
    key: "admin",
    to: "/admin",
    title: "Admin",
    description:
      "Manage users accounts, which applications in the suite they may access, and what they may do in them.",
    icon: UserRoundCogIcon,
    colour: "text-app-admin",
    hover: "hover:border-app-admin hover:bg-app-admin/10",
  },
  {
    key: "people",
    to: "/people",
    title: "People",
    description: "The list of everybody that the system knows about and their details.",
    icon: UsersIcon,
    colour: "text-app-people",
    hover: "hover:border-app-people hover:bg-app-people/10",
  },
  {
    key: "serving",
    to: "/serving",
    title: "Serving",
    description: "Teams, roles and rotas for everyone who serves.",
    icon: HandHeartIcon,
    colour: "text-app-serving",
    hover: "hover:border-app-serving hover:bg-app-serving/10",
  },
  {
    key: "groups",
    to: "/groups",
    title: "Groups",
    description: "Small groups, who belongs to them and when they meet.",
    icon: UsersRoundIcon,
    colour: "text-app-groups",
    hover: "hover:border-app-groups hover:bg-app-groups/10",
  },
  {
    key: "shepherding",
    to: "/shepherding",
    title: "Shepherding",
    description: "Pastoral care: who is looking after whom, and follow-ups.",
    icon: HeartHandshakeIcon,
    colour: "text-app-shepherding",
    hover: "hover:border-app-shepherding hover:bg-app-shepherding/10",
  },
  {
    key: "calendar",
    to: "/calendar",
    title: "Calendar",
    description: "Events, services and bookings across the church.",
    icon: CalendarDaysIcon,
    colour: "text-app-calendar",
    hover: "hover:border-app-calendar hover:bg-app-calendar/10",
  },
]

type AppEntry = (typeof APPS)[number]

// Before the order was stored with the account, it was kept in this browser. It is copied to the
// account once, the first time the dashboard opens for someone with no saved order, then removed.
const LEGACY_ORDER_STORAGE_KEY = "dashboard-app-order"

function readLegacyOrder(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(LEGACY_ORDER_STORAGE_KEY) ?? "[]")
    return Array.isArray(saved)
      ? saved
          .filter((key): key is string => typeof key === "string" && key !== "")
          .slice(0, DASHBOARD_ORDER_MAX)
      : []
  } catch {
    return []
  }
}

// Saved order first; any app not in it (newly added, or newly permitted) follows in default order.
function applyOrder(entries: AppEntry[], savedOrder: string[]): AppEntry[] {
  const position = (key: string) => {
    const index = savedOrder.indexOf(key)
    return index === -1 ? Number.MAX_SAFE_INTEGER : index
  }
  return [...entries].sort((a, b) => position(a.key) - position(b.key))
}

export const Route = createFileRoute("/dashboard")({
  // Set by the email verification link: `emailVerified=1`, plus `error=<CODE>` if it failed.
  validateSearch: (search: Record<string, unknown>): { emailVerified?: 1; error?: string } => ({
    ...(search.emailVerified === 1 || search.emailVerified === "1"
      ? { emailVerified: 1 as const }
      : {}),
    ...(typeof search.error === "string" ? { error: search.error } : {}),
  }),
  // Route guard: runs on the server for direct loads and on navigation, before the page renders.
  beforeLoad: async ({ context, search }) => {
    // const user = await getSessionUser();
    const result = await isUserSignedIn()
    const signedIn = result
      .match()
      .with("NotSignedIn", () => {
        throw redirect({ to: "/" })
      })
      .with("Success", ({ value }) => ({ user: value }))
      .exhaustive()

    // With only one app there is nothing to choose, so go straight to it. Not while there is an
    // email verification result to report: the page clears it, and this runs again.
    if (!search.emailVerified && !search.error) {
      const apps = await getUserApps(context.queryClient)
      const permissions = await context.queryClient.query(myPermissionsQuery(signedIn.user.id))
      const to = soleApp(apps, permissions)
      if (to) throw redirect({ to, replace: true })
    }
    return signedIn
  },
  // Prefetch into the Query cache (staleTime: Infinity), so later visits skip the fetch.
  loader: ({ context }) => {
    return getUserApps(context.queryClient)
  },
  component: RouteComponent,
})

function RouteComponent() {
  const userApps = Route.useLoaderData()
  const { emailVerified, error } = Route.useSearch()
  const navigate = Route.useNavigate()

  // Report the result of an email verification link, then tidy the address bar.
  useEffect(() => {
    if (!emailVerified && !error) return
    if (error) {
      toast.error(
        error === "TOKEN_EXPIRED"
          ? "That verification link has expired. Try signing in to get a new one."
          : "That verification link is not valid. Try signing in to get a new one.",
      )
    } else {
      toast.success("Your email address has been verified.")
    }
    void navigate({ search: {}, replace: true })
  }, [emailVerified, error, navigate])

  const { user } = Route.useRouteContext()

  return (
    <div className="flex min-h-svh flex-col">
      {/* Three equal columns keep the title centred whatever is on either side. */}
      <nav className="grid grid-cols-[1fr_auto_1fr] items-center border-b p-6">
        {/* The logo is the V of "Vantage". Its drawing has a margin inside the image, so it is nudged
            down onto the text's baseline and the text pulled in to meet it. Phones show the V only. */}
        <Link
          to="/dashboard"
          aria-label="Vantage"
          className="flex items-baseline justify-self-start font-display text-3xl font-bold text-blue-950 dark:text-blue-100"
        >
          <img src="/vantage-icon.svg" alt="" className="-mr-0.5 size-8 translate-y-[0.09em]" />
          <span aria-hidden="true" className="hidden sm:inline text-xl">
            antage
          </span>
        </Link>
        <h1 className="font-display text-2xl font-bold sm:text-4xl lg:text-6xl text-blue-950 dark:text-blue-100 filter-[drop-shadow(0_0_6px_rgb(147_197_253/0.6))_drop-shadow(0_0_20px_rgb(96_165_250/0.4))]">
          Venture Vantage
        </h1>
        <div className="flex items-center justify-end gap-2">
          <UserMenu user={user} />
        </div>
      </nav>
      <main className="flex flex-1 items-center justify-center">
        <div className="mx-auto mb-12 mt-4 px-3 flex w-full max-w-5xl flex-wrap gap-8">
          {/* Stub: no access to anything yet. Wording and any next step (e.g. who to ask) to come. */}
          {userApps.none && (
            <Empty className="w-full border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <LockIcon />
                </EmptyMedia>
                <EmptyTitle>No access yet</EmptyTitle>
                <EmptyDescription>
                  You have successfully signed in, but unfortunately do not have access to any of
                  the applications in Venture Vantage.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          <SortableAppCards userId={user.id} apps={APPS.filter((app) => userApps[app.key])} />
        </div>
      </main>
    </div>
  )
}

// The app cards, which the user can drag into their own order. Only the grip handle starts a drag,
// so the card itself stays an ordinary link; the handle also works from the keyboard (focus it,
// press Space, move with the arrow keys, then Space again).
function SortableAppCards({ userId, apps }: { userId: string; apps: AppEntry[] }) {
  // The order comes with the user's permissions, which the route has already loaded, so the
  // server renders the saved order and the browser matches it.
  const { dashboardOrder } = usePreferences(userId)
  const savePreferences = useSavePreferences(userId)

  // One-time move of an order saved in this browser to the account (see LEGACY_ORDER_STORAGE_KEY).
  useEffect(() => {
    if (dashboardOrder) return
    const legacy = readLegacyOrder()
    if (legacy.length === 0) return
    savePreferences({ dashboardOrder: legacy })
      .then(() => localStorage.removeItem(LEGACY_ORDER_STORAGE_KEY))
      .catch(() => {
        // Not saved: keep the browser copy and try again next time.
      })
  }, [dashboardOrder, savePreferences])

  const items = applyOrder(apps, dashboardOrder ?? [])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const keys: string[] = items.map((item) => item.key)
    const next = arrayMove(keys, keys.indexOf(String(active.id)), keys.indexOf(String(over.id)))
    // The new order shows at once; if it cannot be saved it goes back and the user is told.
    savePreferences({ dashboardOrder: next }).catch(() => {
      toast.error("Your card order could not be saved.")
    })
  }

  return (
    <DndContext
      id="dashboard-app-cards"
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={items.map((item) => item.key)} strategy={rectSortingStrategy}>
        {items.map((app) => (
          <SortableAppCard key={app.key} app={app} />
        ))}
      </SortableContext>
    </DndContext>
  )
}

function SortableAppCard({ app }: { app: AppEntry }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: app.key })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${CARD_WRAPPER} ${isDragging ? "z-10 opacity-80 shadow-lg" : ""}`}
    >
      <Link to={app.to} className="flex min-w-0 w-full">
        <Item variant="outline" className={`${CARD} ${app.hover}`}>
          <ItemMedia variant="icon" className={CARD_ICON_BOX}>
            <app.icon className={`${CARD_ICON} ${app.colour}`} />
          </ItemMedia>
          <ItemContent className="w-full min-w-0 gap-3 lg:gap-4">
            <ItemTitle className={`${CARD_TITLE} ${app.colour} pr-9`}>{app.title}</ItemTitle>
            <ItemDescription className={CARD_DESCRIPTION}>
              <p>{app.description}</p>
            </ItemDescription>
          </ItemContent>
        </Item>
        {/* Vertically centred on the right edge, in the same column as the drag handle above it (same 26px width, same
            12px inset). Not part of the text flow, so it never takes room from the title. */}
        <span className="pointer-events-none absolute top-1/2 right-3 flex w-[26px] -translate-y-1/2 justify-center">
          <ChevronRightIcon className={CARD_CHEVRON} />
        </span>
      </Link>
      {/* A sibling of the link, not inside it, so grabbing it never follows the link. Top right
          so the title leaves room for it (pr-9). */}
      <button
        type="button"
        ref={setActivatorNodeRef}
        aria-label={`Reorder ${app.title}`}
        className="absolute top-3 right-3 z-10 cursor-grab touch-none rounded border border-border bg-background/60 p-1 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVerticalIcon className="size-4" />
      </button>
    </div>
  )
}
