import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { RolePeople, type Service } from "./role-people"

// The server functions are not called by drawing the list.
vi.mock("./notify.fn", () => ({}))
vi.mock("./service-detail.fn", () => ({}))
vi.mock("./service-person-adder", () => ({ ServicePersonAdder: () => null }))

const person = (id: string, name: string) => ({
  id,
  personId: `p-${id}`,
  name,
  isActive: true,
  isChild: false,
})
const role = {
  id: "r",
  name: "Vocals",
  description: null,
  pool: [],
  people: [person("1", "Ann"), person("2", "Ben"), person("3", "Cat"), person("4", "Dan")],
}

const html = (past: boolean, canEdit: boolean) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <RolePeople
        service={
          {
            id: "s",
            past,
            canEdit,
            teams: [{ id: "t", name: "Band", description: null, roles: [role] }],
            elsewhere: {},
            unavailable: {},
            statuses: { "1": "accepted", "2": "declined", "3": "waiting", "4": "not-notified" },
            declineReasons: { "2": "Away that week" },
          } as unknown as Service
        }
        role={role}
        roleName="Vocals"
        unnamed={false}
        writtenOut={false}
        onWrittenOutChange={() => {}}
      />
    </QueryClientProvider>,
  )

const SHOWN = ["accepted", "declined", "waiting", "not notified", "Away that week"]

describe.each([
  { view: "read-only", canEdit: false },
  { view: "editing", canEdit: true },
])("RolePeople $view", ({ canEdit }) => {
  it("shows where each person stands on a service to come", () => {
    const out = html(false, canEdit)
    for (const text of SHOWN) expect(out).toContain(text)
  })

  it("shows only who served on a past service", () => {
    const out = html(true, canEdit)
    for (const text of SHOWN) expect(out).not.toContain(text)
    for (const name of ["Ann", "Ben", "Cat", "Dan"]) expect(out).toContain(name)
  })
})
