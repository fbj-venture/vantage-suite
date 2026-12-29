import { asc, eq } from "drizzle-orm"
import { drizzle } from "drizzle-orm/node-postgres"
import { afterAll, describe, expect, it } from "vite-plus/test"

import { calendarEvent } from "#/calendar"
import * as schema from "#/db/schema"
import { answerRole, myServing, setHouseholdAnswers } from "./my-serving.query"
import { acceptAssignment, answeredByOthers } from "./notify.query"
import type { Tx } from "./transaction"

/*
 * Against a real database, rolled back afterwards. Only when asked for:
 * DB_TESTS=1 pnpm exec varlock run -- pnpm exec vp test household-answers
 */
const run = process.env.DB_TESTS === "1"
const db = run
  ? drizzle({ connection: process.env.DATABASE_URL!, schema, casing: "snake_case" })
  : null

const ROLLBACK = new Error("rollback")
const from = new Date("2031-01-01T00:00:00Z")
const audit = { createdBy: "test", updatedBy: "test" }

/** John and Jane share a household with their child; Sam lives elsewhere. All but the child can sign in. */
async function seed(tx: Tx) {
  const people = await tx
    .insert(schema.person)
    .values(
      ["John", "Jane", "Kid", "Sam"].map((firstName) => ({
        firstName,
        lastName: "Testperson",
        isChild: firstName === "Kid",
        ...audit,
      })),
    )
    .returning({ id: schema.person.id })
  const [john, jane, kid, sam] = people.map((row) => row.id)
  const [home] = await tx
    .insert(schema.household)
    .values({ name: "Testperson", ...audit })
    .returning({ id: schema.household.id })
  await tx
    .insert(schema.householdMember)
    .values([john, jane, kid].map((personId) => ({ personId, householdId: home.id, ...audit })))
  for (const [userId, personId, name] of [
    ["u-john", john, "John Testperson"],
    ["u-jane", jane, "Jane Testperson"],
    ["u-sam", sam, "Sam Testperson"],
  ]) {
    await tx.insert(schema.user).values({ id: userId, name, email: `${userId}@example.test` })
    await tx.insert(schema.userPerson).values({ userId, personId, createdBy: "test" })
  }
  const [event] = await tx
    .insert(calendarEvent)
    .values({ title: "Sunday", startsAt: new Date("2031-02-02T07:00:00Z"), ...audit })
    .returning({ id: calendarEvent.id })
  const [service] = await tx
    .insert(schema.service)
    .values({ title: "Sunday", eventId: event.id, ...audit })
    .returning({ id: schema.service.id })
  const [team] = await tx
    .insert(schema.serviceTeam)
    .values({ serviceId: service.id, name: "Band", ...audit })
    .returning({ id: schema.serviceTeam.id })
  const [role] = await tx
    .insert(schema.serviceTeamRole)
    .values({ teamId: team.id, name: "Vocals", ...audit })
    .returning({ id: schema.serviceTeamRole.id })
  const [assignment] = await tx
    .insert(schema.serviceTeamPerson)
    .values({ teamId: team.id, teamRoleId: role.id, personId: john, ...audit })
    .returning({ id: schema.serviceTeamPerson.id })
  return { serviceId: service.id, assignmentId: assignment.id }
}

const rolledBack = (body: (tx: Tx, ids: Awaited<ReturnType<typeof seed>>) => Promise<void>) =>
  expect(
    db!.transaction(async (tx) => {
      await body(tx, await seed(tx))
      throw ROLLBACK
    }),
  ).rejects.toBe(ROLLBACK)

const rolesOf = async (tx: Tx, userId: string) => (await myServing(tx, userId, from)).roles

describe.runIf(run)("household members answering", () => {
  afterAll(() => db!.$client.end())

  it("shows and allows nothing until the person opts in", () =>
    rolledBack(async (tx, { assignmentId }) => {
      expect(await rolesOf(tx, "u-jane")).toEqual([])
      const result = await answerRole(tx, "u-jane", assignmentId, "accepted", "Jane", from)
      expect(result.ok).toBe(false)
    }))

  it("lets an adult in the household answer once opted in, and names them", () =>
    rolledBack(async (tx, { serviceId, assignmentId }) => {
      await setHouseholdAnswers(tx, "u-john", true, "John Testperson")
      expect(await rolesOf(tx, "u-jane")).toMatchObject([{ mine: false, answeredBy: null }])
      const result = await answerRole(
        tx,
        "u-jane",
        assignmentId,
        "accepted",
        "Jane Testperson",
        from,
      )
      expect(result).toEqual({ ok: true })
      expect(await rolesOf(tx, "u-john")).toMatchObject([
        { reply: "accepted", answeredBy: "Jane Testperson" },
      ])
      expect(await answeredByOthers(tx, serviceId)).toEqual({ [assignmentId]: "Jane Testperson" })
    }))

  it("names nobody for the person's own answer", () =>
    rolledBack(async (tx, { serviceId, assignmentId }) => {
      await answerRole(tx, "u-john", assignmentId, "accepted", "John Testperson", from)
      expect(await rolesOf(tx, "u-john")).toMatchObject([{ answeredBy: null }])
      expect(await answeredByOthers(tx, serviceId)).toEqual({})
    }))

  it("names an editor who marked it accepted", () =>
    rolledBack(async (tx, { serviceId, assignmentId }) => {
      await acceptAssignment(tx, assignmentId, "Ed Itor")
      expect(await answeredByOthers(tx, serviceId)).toEqual({ [assignmentId]: "Ed Itor" })
    }))

  it("stops as soon as the person opts out", () =>
    rolledBack(async (tx, { assignmentId }) => {
      await setHouseholdAnswers(tx, "u-john", true, "John Testperson")
      await setHouseholdAnswers(tx, "u-john", false, "John Testperson")
      const result = await answerRole(tx, "u-jane", assignmentId, "accepted", "Jane", from)
      expect(result.ok).toBe(false)
    }))

  it("never lets another household or a child answer for them", () =>
    rolledBack(async (tx) => {
      await setHouseholdAnswers(tx, "u-john", true, "John Testperson")
      expect(await rolesOf(tx, "u-sam")).toEqual([])
      expect((await myServing(tx, "u-john", from)).householdMayAnswer).toBe(true)
      expect((await myServing(tx, "u-jane", from)).householdMayAnswer).toBe(false)
    }))

  const history = (tx: Tx, assignmentId: string) =>
    tx
      .select()
      .from(schema.behalfReply)
      .where(eq(schema.behalfReply.assignmentId, assignmentId))
      .orderBy(asc(schema.behalfReply.id))

  it("keeps every answer given for someone else, but not their own", () =>
    rolledBack(async (tx, { assignmentId }) => {
      await setHouseholdAnswers(tx, "u-john", true, "John Testperson")
      await answerRole(tx, "u-jane", assignmentId, "accepted", "Jane Testperson", from)
      await answerRole(tx, "u-john", assignmentId, "declined", "John Testperson", from, "Away")
      await answerRole(tx, "u-jane", assignmentId, "accepted", "Jane Testperson", from)
      await acceptAssignment(tx, assignmentId, "Ed Itor")
      const rows = await history(tx, assignmentId)
      expect(rows.map((row) => [row.reply, row.createdBy])).toEqual([
        ["accepted", "Jane Testperson"],
        ["accepted", "Jane Testperson"],
        ["accepted", "Ed Itor"],
      ])
      expect(rows[0]).toMatchObject({
        personName: "John Testperson",
        serviceTitle: "Sunday",
        startsAt: new Date("2031-02-02T07:00:00Z"),
        team: "Band",
        role: "Vocals",
        declineReason: null,
      })
    }))

  it("keeps the history after they are taken off the roster", () =>
    rolledBack(async (tx, { assignmentId }) => {
      await acceptAssignment(tx, assignmentId, "Ed Itor")
      await tx.delete(schema.serviceTeamPerson).where(eq(schema.serviceTeamPerson.id, assignmentId))
      expect(await history(tx, assignmentId)).toHaveLength(1)
    }))
})
