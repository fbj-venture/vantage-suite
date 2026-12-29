import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { requireEditor } from "./require-editor"
import { requireScheduler } from "./require-scheduler"
import { requireServingViewer } from "./require-serving-viewer"
import { requireTemplateEditor } from "./require-template-editor"

// The middleware itself is run here, with the session and the stored levels stood in for.
const held = vi.hoisted(() => ({ signedIn: true, serving: [] as string[] }))

vi.mock("@tanstack/react-start", () => ({
  createMiddleware: () => ({ server: (run: unknown) => run }),
}))
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeaders: () => new Headers() }))
vi.mock("#/lib/auth", () => ({
  auth: { api: { getSession: async () => (held.signedIn ? { user: { id: "u" } } : null) } },
}))
vi.mock("#/db", () => ({
  db: { select: () => ({ from: () => ({ where: async () => [{ serving: held.serving }] }) }) },
}))
vi.mock("./actor-name", () => ({ actorName: async () => "Name" }))

beforeEach(() => {
  held.signedIn = true
  held.serving = []
})

const run = (guard: unknown) =>
  (guard as (args: { next: () => string }) => Promise<string>)({ next: () => "passed" })

const guards = {
  viewer: requireServingViewer,
  editor: requireEditor,
  scheduler: requireScheduler,
  "template-editor": requireTemplateEditor,
}

describe.each([
  { levels: [], passes: [] },
  { levels: ["viewer"], passes: ["viewer"] },
  { levels: ["editor"], passes: [] },
  { levels: ["scheduler"], passes: [] },
  { levels: ["template-editor"], passes: [] },
  { levels: ["viewer", "editor"], passes: ["viewer", "editor"] },
  { levels: ["viewer", "scheduler"], passes: ["viewer", "editor", "scheduler"] },
  { levels: ["viewer", "template-editor"], passes: ["viewer", "template-editor"] },
  { levels: ["all"], passes: ["viewer", "editor", "scheduler", "template-editor"] },
])("holding $levels", ({ levels, passes }) => {
  it.each(Object.entries(guards))("%s guard", async (name, guard) => {
    held.serving = levels
    if (passes.includes(name)) await expect(run(guard)).resolves.toBe("passed")
    else await expect(run(guard)).rejects.toThrow("Not authorised")
  })
})

it.each(Object.entries(guards))("%s guard refuses someone not signed in", async (_name, guard) => {
  held.signedIn = false
  held.serving = ["all"]
  await expect(run(guard)).rejects.toThrow("Not signed in")
})

it.each([
  { levels: ["viewer", "editor"], maySchedule: false },
  { levels: ["viewer", "scheduler"], maySchedule: true },
  { levels: ["all"], maySchedule: true },
])("editor guard says whether $levels may schedule", async ({ levels, maySchedule }) => {
  held.serving = levels
  const guard = requireEditor as unknown as (args: {
    next: (passed: { context: object }) => object
  }) => Promise<object>
  await expect(guard({ next: (passed) => passed })).resolves.toMatchObject({
    context: { maySchedule },
  })
})
