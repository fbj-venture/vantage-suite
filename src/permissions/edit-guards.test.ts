import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { Route as personEdit } from "#/routes/people/$personId/edit"
import { Route as blockouts } from "#/routes/serving/blockouts"
import { Route as lineup } from "#/routes/serving/lineup"
import { Route as orderItems } from "#/routes/serving/order-items"
import { Route as templates } from "#/routes/serving/templates/route"

vi.mock("#/permissions/app-access", () => ({ getAppUser: () => Promise.resolve({ id: "u" }) }))

let levels: { people?: string[]; serving?: string[] } = {}
beforeEach(() => {
  levels = {}
})

/** Runs a page's guard for a user with `levels`; resolves unless it redirects. */
const enter = (route: { options: { beforeLoad?: unknown } }) =>
  (route.options.beforeLoad as (args: object) => Promise<void>)({
    context: { queryClient: { query: () => Promise.resolve(levels) } },
    params: { personId: "p" },
  })

describe("editing pages", () => {
  it("opens the person edit page to a People editor only", async () => {
    await expect(enter(personEdit)).rejects.toBeDefined()
    levels = { people: ["viewer"] }
    await expect(enter(personEdit)).rejects.toBeDefined()
    levels = { people: ["viewer", "editor"] }
    await expect(enter(personEdit)).resolves.toBeUndefined()
  })

  it("opens the order of service items page to an editor or scheduler", async () => {
    levels = { serving: ["viewer", "template-editor"] }
    await expect(enter(orderItems)).rejects.toBeDefined()
    levels = { serving: ["viewer", "editor"] }
    await expect(enter(orderItems)).resolves.toBeUndefined()
    levels = { serving: ["viewer", "scheduler"] }
    await expect(enter(orderItems)).resolves.toBeUndefined()
  })

  it("opens the blockout dates page to a scheduler only", async () => {
    levels = { serving: ["viewer", "editor"] }
    await expect(enter(blockouts)).rejects.toBeDefined()
    levels = { serving: ["viewer", "scheduler"] }
    await expect(enter(blockouts)).resolves.toBeUndefined()
  })

  it("opens the lineup to a scheduler only", async () => {
    levels = { serving: ["viewer", "editor"] }
    await expect(enter(lineup)).rejects.toBeDefined()
    levels = { serving: ["viewer", "scheduler"] }
    await expect(enter(lineup)).resolves.toBeUndefined()
  })

  it("opens the template pages to a template editor only", async () => {
    levels = { serving: ["viewer", "scheduler"] }
    await expect(enter(templates)).rejects.toBeDefined()
    levels = { serving: ["viewer", "template-editor"] }
    await expect(enter(templates)).resolves.toBeUndefined()
  })
})
