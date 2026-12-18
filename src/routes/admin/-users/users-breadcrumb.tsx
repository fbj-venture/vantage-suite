import { Link } from "@tanstack/react-router"
import { Fragment } from "react"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "#/components/ui/breadcrumb"

/**
 * Breadcrumb for the users screens: Dashboard > Users > (the page the user is on).
 * On the users list itself, leave `current` out and "Users" is the current page; on a
 * deeper page, pass its name and "Users" becomes a link back to the list.
 */
export function UsersBreadcrumb({ current }: { current?: string }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to="/dashboard">Dashboard</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          {current ? (
            <BreadcrumbLink asChild>
              <Link to="/admin">Users</Link>
            </BreadcrumbLink>
          ) : (
            <BreadcrumbPage>Users</BreadcrumbPage>
          )}
        </BreadcrumbItem>
        {current && (
          <Fragment>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{current}</BreadcrumbPage>
            </BreadcrumbItem>
          </Fragment>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
