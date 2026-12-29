import type { ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vite-plus/test"

import type { ListedPerson, ListSearch, NameStyle } from "#/lib/people-list"
import { PeopleTable } from "./people-table"

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a data-to={to}>{children}</a>,
  useNavigate: () => () => {},
}))

const make = (firstName: string, lastName: string | null, over: Partial<ListedPerson> = {}) => ({
  id: firstName,
  firstName,
  nickname: null,
  middleName: null,
  lastName,
  isChild: false,
  isActive: true,
  isAttendee: true,
  phone: null,
  email: null,
  photoThumbnail: null,
  households: [],
  ...over,
})

// Twelve people the defaults keep, and one they do not.
const people = [
  make("Zed", null),
  ..."KJIHGFEDCBA".split("").map((letter) => make(`${letter}ann`, `${letter}son`)),
  make("Gone", "Aaron", { isActive: false }),
]

const show = (
  search: ListSearch,
  canEdit = false,
  nameStyle?: NameStyle,
  listed: ListedPerson[] = people,
) => {
  const out = renderToStaticMarkup(
    <PeopleTable
      people={listed}
      search={search}
      nameStyle={nameStyle}
      onNameStyle={() => {}}
      pageSize={10}
      canEdit={canEdit}
      onChange={() => {}}
      onPageSize={() => {}}
    />,
  )
  return {
    out,
    names: [...out.matchAll(/data-slot="person-name"[^>]*>([^<]*)</g)].map((match) => match[1]),
  }
}

describe("PeopleTable", () => {
  it("shows the first page of active attendees by surname", () => {
    const { names, out } = show({})
    expect(names).toHaveLength(10)
    expect(names.slice(0, 2)).toEqual(["Aann Ason", "Bann Bson"])
    expect(out).toContain("12 of 13 people")
    expect(out).toContain("Page 1 of 2")
  })

  it("shows the page in the address, and the last one if it is past the end", () => {
    expect(show({ page: 2 }).names).toEqual(["Kann Kson", "Zed"])
    expect(show({ page: 9 }).out).toContain("Page 2 of 2")
  })

  it("sorts the other way round", () => {
    expect(show({ dir: "desc" }).names.slice(0, 2)).toEqual(["Zed", "Kann Kson"])
  })

  it("has no link on a name: each row can be focused and clicked as a whole", () => {
    const { out } = show({})
    // None of these people has a phone or email.
    expect(out).not.toContain("<a ")
    expect(out.match(/<tr tabindex="0"/g)).toHaveLength(10)
  })

  it("offers an export after the count", () => {
    expect(show({}).out).toMatch(/12 of 13 people[\s\S]*Export<\/button>/)
  })

  it("shows names the chosen way", () => {
    expect(show({}, false, "last-first").names[0]).toBe("Ason, Aann")
    expect(show({}).out).toContain("Name as")
  })

  it("sorts by first name when asked", () => {
    expect(show({ sort: "given" }).names.slice(0, 2)).toEqual(["Aann Ason", "Bann Bson"])
    expect(show({ sort: "given", dir: "desc" }).names[0]).toBe("Zed")
    expect(show({}).out).toContain("Sort by")
  })

  it("links a phone number to the dialer and WhatsApp, and an email to a new message", () => {
    const { out } = show({ q: "cara" }, false, undefined, [
      make("Cara", "Cole", { phone: "+27823938947", email: "cara@example.com" }),
    ])
    expect(out).toMatch(/href="tel:\+27823938947"[\s\S]*href="https:\/\/wa\.me\/27823938947/)
    expect(out).toContain('href="mailto:cara@example.com"')
  })

  it("shows Active in the success colour and Inactive greyed out", () => {
    expect(show({ q: "bann" }).out).toMatch(
      /class="[^"]*text-success-foreground[^"]*"[^>]*>Active</,
    )
    expect(show({ active: "inactive" }).out).toMatch(
      /class="[^"]*text-muted-foreground[^"]*"[^>]*>Inactive</,
    )
  })

  it("shows Attendee in the success colour and Non-attendee in the warning one", () => {
    expect(show({ q: "bann" }).out).toMatch(
      /class="[^"]*text-success-foreground[^"]*"[^>]*>Attendee</,
    )
    const { out } = show({ attendance: "non-attendees" }, false, undefined, [
      make("Cara", "Cole", { isAttendee: false }),
    ])
    expect(out).toMatch(/class="[^"]*bg-amber-500[^"]*"[^>]*>Non-attendee</)
  })

  it("links a household name to its page for an editor only", () => {
    const listed = [make("Cara", "Cole", { households: ["Cole home"], householdId: "h1" })]
    expect(show({}, true, undefined, listed).out).toContain(
      '<a data-to="/people/households/$householdId/edit">Cole home</a>',
    )
    expect(show({}, false, undefined, listed).out).not.toContain("<a ")
  })

  it("searches and filters", () => {
    expect(show({ q: "bann" }).names).toEqual(["Bann Bson"])
    expect(show({ active: "inactive" }).names).toEqual(["Gone Aaron"])
    expect(show({ q: "nobody" }).out).toContain("No people match.")
  })
})
