import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, Link, useRouter } from "@tanstack/react-router"
import { ContactIcon, PencilIcon, Trash2Icon, UserIcon } from "lucide-react"
import { useState } from "react"

import { formatIsoDateTime } from "#/lib/date-format"
import { useCanEditPeople } from "#/permissions/use-people-ability"
import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#/components/ui/card"
import { Badge } from "#/components/ui/badge"
import { Button } from "#/components/ui/button"
import { appTextClass } from "./app-colours"
import { ActiveDialog } from "./active-dialog"
import { DeleteDialog } from "./delete-dialog"
import { EditDialog } from "./edit-dialog"
import { PermissionsForm } from "./permissions-form"
import { ProfileForm } from "./profile-form"
import { ALL_LEVEL, levelLabel } from "./schemas/permissions"
import { UsersBreadcrumb } from "./users-breadcrumb"
import { adminUserQuery } from "./user.queries"
import { isInactive } from "./user-status"

const layout = getRouteApi("/admin")

const PROVIDER_LABELS: Record<string, string> = { credential: "Email and password" }

/** One label/value pair. Empty values render as a muted dash so gaps are visible. */
function Field({
  label,
  labelClassName = "text-muted-foreground",
  children,
}: {
  label: string
  labelClassName?: string
  children?: React.ReactNode
}) {
  const empty = children === undefined || children === null || children === ""
  return (
    <div className="grid grid-cols-[10rem_1fr] items-baseline gap-3 py-2 text-sm">
      <dt className={labelClassName}>{label}</dt>
      <dd className="min-w-0 [overflow-wrap:anywhere]">
        {empty ? <span className="text-muted-foreground">-</span> : children}
      </dd>
    </div>
  )
}

function Section({
  title,
  description,
  action,
  children,
}: {
  title: string
  description: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Card className="bg-card/50">
      <CardHeader>
        <CardTitle className="font-display">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>
        <dl className="divide-y">{children}</dl>
      </CardContent>
    </Card>
  )
}

export function UserDetail({ userId }: { userId: string }) {
  const { data } = useSuspenseQuery(adminUserQuery(userId))
  const [activeOpen, setActiveOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const router = useRouter()
  const canEditPeople = useCanEditPeople(layout.useLoaderData().id)
  // The route loader throws notFound() before this renders without data.
  if (!data) return null

  const { user, personId, permissions, accounts, sessions, lastSignIn } = data

  const inactive = isInactive(user)

  const apps = [
    { name: "People", levels: permissions.people },
    { name: "Serving", levels: permissions.serving },
    { name: "Groups", levels: permissions.groups },
    { name: "Shepherding", levels: permissions.shepherding },
    { name: "Calendar", levels: permissions.calendar },
  ]

  return (
    <div className="flex flex-col gap-6">
      <UsersBreadcrumb current={user.name} />

      <header className="flex items-center gap-4">
        <Avatar className="size-14">
          {user.image && <AvatarImage src={user.image} alt="" />}
          <AvatarFallback>
            <UserIcon className="size-6" />
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h1 className="font-display truncate text-2xl font-bold">{user.name}</h1>
          <p className="truncate text-sm text-muted-foreground">{user.email}</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {inactive && <Badge variant="destructive">Inactive</Badge>}
          {personId && canEditPeople && (
            <Button variant="outline" size="sm" asChild>
              <Link to="/people/$personId" params={{ personId }}>
                <ContactIcon />
                View in People
              </Link>
            </Button>
          )}
          <Button variant="destructive" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2Icon />
            Delete
          </Button>
          <DeleteDialog
            user={user}
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            onDeleted={() => router.navigate({ to: "/admin" })}
          />
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title="Profile"
          description="Who this person is in the system, and their role."
          action={
            <EditDialog
              label="Edit profile"
              title="Edit profile"
              description="Change this user's name, email address and role. Admins can manage every user and all permissions."
            >
              {({ close }) => <ProfileForm user={user} onDone={close} />}
            </EditDialog>
          }
        >
          <Field label="Name">{user.name}</Field>
          <Field label="Email">{user.email}</Field>
          <Field label="Email verified">
            <Badge variant={user.emailVerified ? "outline" : "secondary"}>
              {user.emailVerified ? "Verified" : "Unverified"}
            </Badge>
          </Field>
          <Field label="Role">
            <Badge variant="secondary">{user.role ?? "user"}</Badge>
          </Field>
          {personId && canEditPeople && (
            <Field label="Person">
              <span className="flex flex-wrap gap-x-4 gap-y-1">
                <Link
                  to="/people/$personId"
                  params={{ personId }}
                  className="font-medium text-app-people underline-offset-4 hover:underline"
                >
                  View personal details in People
                </Link>
                <Link
                  to="/people/$personId/edit"
                  params={{ personId }}
                  className="font-medium text-app-people underline-offset-4 hover:underline"
                >
                  Edit in People
                </Link>
              </span>
            </Field>
          )}
          <Field label="User ID">
            <code>{user.id}</code>
          </Field>
        </Section>

        <Section
          title="App permissions"
          description="Which applications they can open, and at what level."
          action={
            <EditDialog
              label="Edit app permissions"
              title="Edit app permissions"
              description="Choose the levels this user has in each application. Leave all boxes empty for no access."
            >
              {({ close }) => (
                <PermissionsForm userId={user.id} current={permissions} onDone={close} />
              )}
            </EditDialog>
          }
        >
          {apps.map(({ name, levels }) => (
            <Field key={name} label={name} labelClassName={`font-medium ${appTextClass(name)}`}>
              {levels.length === 0 ? (
                <span className="text-muted-foreground">No access</span>
              ) : // "All" includes every other level, so it stands in for the list.
              levels.includes(ALL_LEVEL as never) ? (
                levelLabel(ALL_LEVEL)
              ) : (
                levels.map(levelLabel).join(", ")
              )}
            </Field>
          ))}
        </Section>

        <Section
          title="Active status"
          description="Whether this person can sign in. Inactive users cannot."
          action={
            <>
              <Button
                variant="outline"
                size="sm"
                aria-label="Change active status"
                onClick={() => setActiveOpen(true)}
              >
                <PencilIcon />
                Edit
              </Button>
              <ActiveDialog user={user} open={activeOpen} onOpenChange={setActiveOpen} />
            </>
          }
        >
          <Field label="Active">
            {/* Display-only: not focusable and ignores clicks, so it can never be toggled. */}
            <input
              type="checkbox"
              checked={!inactive}
              readOnly
              tabIndex={-1}
              aria-label={`${user.name} is ${inactive ? "inactive" : "active"}`}
              className="pointer-events-none size-4 accent-primary"
            />
          </Field>
          <Field label="Reason">{inactive ? user.banReason : null}</Field>
        </Section>

        <Section
          title="Sign-in and security"
          description="How they sign in, and where they are signed in now."
          action={
            <EditDialog
              label="Security actions"
              title="Security actions"
              description="Reset the password or sign this user out everywhere."
            />
          }
        >
          <Field label="Last sign-in">
            {lastSignIn ? formatIsoDateTime(lastSignIn) : "No recent sign-in on record"}
          </Field>
          <Field label="Sign-in methods">
            {accounts.length === 0
              ? null
              : accounts.map((a) => PROVIDER_LABELS[a.providerId] ?? a.providerId).join(", ")}
          </Field>
          <Field label="Active sessions">
            {sessions.length === 0 ? (
              "None"
            ) : (
              <ul className="flex flex-col gap-2">
                {sessions.map((s) => (
                  <li key={s.id} className="rounded-md border p-2">
                    <p>Signed in {formatIsoDateTime(s.createdAt)}</p>
                    <p className="text-xs text-muted-foreground">
                      Expires {formatIsoDateTime(s.expiresAt)}
                      {s.ipAddress ? ` - ${s.ipAddress}` : ""}
                      {s.impersonatedBy ? " - impersonated" : ""}
                    </p>
                    {s.userAgent && (
                      <p className="truncate text-xs text-muted-foreground" title={s.userAgent}>
                        {s.userAgent}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Field>
        </Section>

        <Section
          title="Account history"
          description="When this account was created and last changed."
        >
          <Field label="Created">{formatIsoDateTime(user.createdAt)}</Field>
          <Field label="Last updated">{formatIsoDateTime(user.updatedAt)}</Field>
        </Section>
      </div>
    </div>
  )
}
