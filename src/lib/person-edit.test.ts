import * as v from "valibot"
import { describe, expect, it } from "vite-plus/test"

import {
  AddPersonSchema,
  ContactsSchema,
  DatesSchema,
  defaultContactCopies,
  mainRow,
  nameMatchKey,
  NamesSchema,
  normalisePhone,
  PersonalSchema,
  planContactChanges,
} from "./person-edit"

const names = { prefix: "", firstName: "Ann", nickname: "", middleName: "", lastName: "Smith" }
const dates = {
  birthYear: "",
  birthMonth: "",
  birthDay: "",
  maritalStatus: "",
  anniversary: "",
}
const personal = {
  gender: "",
  isChild: false,
  isActive: true,
  isAttendee: false,
  medicalNotes: "",
}
const parseNames = (o: Partial<typeof names> = {}) => v.safeParse(NamesSchema, { ...names, ...o })
const parseDates = (o: Partial<typeof dates> = {}) => v.safeParse(DatesSchema, { ...dates, ...o })
const parsePersonal = (o: Partial<typeof personal> = {}) =>
  v.safeParse(PersonalSchema, { ...personal, ...o })

/** The parsed values of a result that must have succeeded. */
const output = <T>(result: v.SafeParseResult<v.GenericSchema<unknown, T>>): T => {
  if (!result.success) throw new Error(`Expected success: ${result.issues[0]?.message}`)
  return result.output
}
const firstMessage = (result: { issues?: readonly { message: string }[] }) =>
  result.issues?.[0]?.message

describe("NamesSchema", () => {
  it("turns empty text into null and trims", () => {
    expect(output(parseNames({ firstName: "  Ann ", prefix: "  " }))).toMatchObject({
      firstName: "Ann",
      prefix: null,
    })
  })

  it("needs a first name, nickname or last name", () => {
    expect(parseNames({ firstName: "", lastName: "" }).success).toBe(false)
    expect(parseNames({ firstName: "", lastName: "", nickname: "Bo" }).success).toBe(true)
  })

  it("limits the length of names", () => {
    expect(parseNames({ firstName: "x".repeat(61) }).success).toBe(false)
  })
})

describe("DatesSchema", () => {
  it("turns the birth date text into numbers", () => {
    expect(
      output(parseDates({ birthYear: "1985", birthMonth: "3", birthDay: "14" })),
    ).toMatchObject({ birthYear: 1985, birthMonth: 3, birthDay: 14 })
  })

  it("accepts no dates at all", () => {
    expect(output(parseDates())).toMatchObject({
      birthYear: null,
      birthMonth: null,
      birthDay: null,
      maritalStatus: null,
      anniversary: null,
    })
  })

  it("allows a birth date with no year, including 29 February", () => {
    expect(parseDates({ birthMonth: "2", birthDay: "29" }).success).toBe(true)
  })

  it("needs the month and day together, and a year needs both", () => {
    expect(parseDates({ birthMonth: "3" }).success).toBe(false)
    expect(parseDates({ birthDay: "3" }).success).toBe(false)
    expect(parseDates({ birthYear: "1985" }).success).toBe(false)
  })

  it("rejects a birth date after today, and a year after this year", () => {
    const now = new Date()
    const year = now.getFullYear()
    expect(
      parseDates({ birthYear: String(year + 1), birthMonth: "1", birthDay: "1" }).success,
    ).toBe(false)
    // Tomorrow (or, on the last day of the year, a date in next year) is in the future.
    const tomorrow = new Date(year, now.getMonth(), now.getDate() + 1)
    const future = parseDates({
      birthYear: String(tomorrow.getFullYear()),
      birthMonth: String(tomorrow.getMonth() + 1),
      birthDay: String(tomorrow.getDate()),
    })
    expect(future.success).toBe(false)
    // Today is allowed.
    expect(
      parseDates({
        birthYear: String(year),
        birthMonth: String(now.getMonth() + 1),
        birthDay: String(now.getDate()),
      }).success,
    ).toBe(true)
  })

  it("rejects an anniversary after today", () => {
    const now = new Date()
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const iso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    expect(parseDates({ maritalStatus: "married", anniversary: iso(tomorrow) }).success).toBe(false)
    expect(parseDates({ maritalStatus: "married", anniversary: iso(now) }).success).toBe(true)
  })

  it("rejects days that do not exist, 29 February in a non-leap year, and silly years", () => {
    expect(firstMessage(parseDates({ birthMonth: "4", birthDay: "31" }))).toMatch(/does not exist/)
    expect(parseDates({ birthYear: "2023", birthMonth: "2", birthDay: "29" }).success).toBe(false)
    expect(parseDates({ birthYear: "2024", birthMonth: "2", birthDay: "29" }).success).toBe(true)
    expect(parseDates({ birthYear: "1800", birthMonth: "1", birthDay: "1" }).success).toBe(false)
    expect(parseDates({ birthYear: "3000", birthMonth: "1", birthDay: "1" }).success).toBe(false)
    expect(parseDates({ birthMonth: "13", birthDay: "1" }).success).toBe(false)
    expect(parseDates({ birthYear: "abc", birthMonth: "1", birthDay: "1" }).success).toBe(false)
  })

  it("accepts a real past anniversary, and rejects bad or future dates", () => {
    expect(output(parseDates({ anniversary: "2015-06-20" })).anniversary).toBe("2015-06-20")
    expect(parseDates({ anniversary: "2015-02-30" }).success).toBe(false)
    expect(parseDates({ anniversary: "20/06/2015" }).success).toBe(false)
    expect(parseDates({ anniversary: "2999-01-01" }).success).toBe(false)
  })

  it("accepts only the known marital statuses", () => {
    expect(parseDates({ maritalStatus: "widowed" }).success).toBe(true)
    expect(parseDates({ maritalStatus: "engaged" }).success).toBe(false)
  })
})

describe("PersonalSchema", () => {
  it("accepts the known genders and rejects others", () => {
    expect(parsePersonal({ gender: "male" }).success).toBe(true)
    expect(parsePersonal({ gender: "other" }).success).toBe(false)
  })

  it("turns empty notes into null and limits their length", () => {
    expect(output(parsePersonal({ medicalNotes: "  " })).medicalNotes).toBeNull()
    expect(parsePersonal({ medicalNotes: "x".repeat(5001) }).success).toBe(false)
  })
})

describe("normalisePhone", () => {
  it("keeps international numbers and strips punctuation", () => {
    expect(normalisePhone("+27 82 393 8947")).toBe("+27823938947")
    expect(normalisePhone("+1 (415) 555-2671")).toBe("+14155552671")
    expect(normalisePhone("0044 20 7946 0958")).toBe("+442079460958")
  })

  it("treats a leading 0 as a South African number", () => {
    expect(normalisePhone("082 393 8947")).toBe("+27823938947")
  })

  it("rejects what is not a number", () => {
    for (const bad of ["", "abc", "12345", "+12", "82 393 8947", "+27 82 393 894x"]) {
      expect(normalisePhone(bad)).toBeNull()
    }
  })
})

describe("ContactsSchema", () => {
  const ok = {
    phones: [{ id: null, label: "mobile", number: "082 393 8947", main: true }],
    emails: [{ id: null, label: "home", address: " Ann@Example.com ", main: true }],
    addresses: [
      {
        id: null,
        label: "home",
        address1: "1 Main Rd",
        address2: "",
        address3: "",
        city: "Randburg",
        province: "",
        postalCode: "2194",
        countryCode: "za",
      },
    ],
  }

  it("normalises numbers, lower-cases emails and upper-cases the country", () => {
    const result = output(v.safeParse(ContactsSchema, ok))
    expect(result.phones?.[0]?.number).toBe("+27823938947")
    expect(result.emails?.[0]?.address).toBe("ann@example.com")
    expect(result.addresses?.[0]).toMatchObject({ countryCode: "ZA", address2: null })
  })

  it("rejects an empty label, a bad number, a bad email and an empty address", () => {
    const bad = (patch: object) => v.safeParse(ContactsSchema, { ...ok, ...patch }).success
    expect(bad({ phones: [{ ...ok.phones[0], label: " " }] })).toBe(false)
    expect(bad({ phones: [{ ...ok.phones[0], number: "nope" }] })).toBe(false)
    expect(bad({ emails: [{ ...ok.emails[0], address: "nope" }] })).toBe(false)
    expect(
      bad({ addresses: [{ ...ok.addresses[0], address1: "", city: "", postalCode: "" }] }),
    ).toBe(false)
  })

  it("rejects two main rows and the same number or email twice", () => {
    const phone = ok.phones[0]!
    expect(
      v.safeParse(ContactsSchema, {
        ...ok,
        phones: [phone, { ...phone, number: "083 111 2222" }],
      }).success,
    ).toBe(false)
    expect(
      v.safeParse(ContactsSchema, {
        ...ok,
        phones: [phone, { ...phone, number: "+27 82 393 8947", main: false }],
      }).success,
    ).toBe(false)
  })

  it("accepts just one kind of contact, as each tab sends", () => {
    expect(v.safeParse(ContactsSchema, { phones: ok.phones }).success).toBe(true)
    expect(v.safeParse(ContactsSchema, { emails: [] }).success).toBe(true)
    expect(v.safeParse(ContactsSchema, {}).success).toBe(true)
    // A tab's own rules still apply when it is the only kind sent.
    expect(
      v.safeParse(ContactsSchema, { phones: [{ ...ok.phones[0], number: "nope" }] }).success,
    ).toBe(false)
  })

  it("accepts no contacts at all", () => {
    expect(v.safeParse(ContactsSchema, { phones: [], emails: [], addresses: [] }).success).toBe(
      true,
    )
  })
})

describe("planContactChanges", () => {
  it("adds rows with no id, updates stored ones and deletes the ones left out", () => {
    const plan = planContactChanges(["a", "b", "c"], [{ id: "a" }, { id: null }, { id: "c" }, {}])
    expect(plan.insert).toHaveLength(2)
    expect(plan.update.map((row) => row.id)).toEqual(["a", "c"])
    expect(plan.remove).toEqual(["b"])
  })

  it("does nothing when nothing changed", () => {
    expect(planContactChanges(["a"], [{ id: "a" }])).toMatchObject({ insert: [], remove: [] })
  })

  it("refuses an id that is not the person's, and the same id twice", () => {
    expect(() => planContactChanges(["a"], [{ id: "someone-elses" }])).toThrow()
    expect(() => planContactChanges(["a"], [{ id: "a" }, { id: "a" }])).toThrow()
  })
})

describe("mainRow", () => {
  it("is the marked row, else the first, else null", () => {
    expect(
      mainRow([
        { main: false, n: 1 },
        { main: true, n: 2 },
      ])?.n,
    ).toBe(2)
    expect(
      mainRow([
        { main: false, n: 1 },
        { main: false, n: 2 },
      ])?.n,
    ).toBe(1)
    expect(mainRow([])).toBeNull()
  })
})

describe("defaultContactCopies", () => {
  const phones = [
    { number: "+27820000001", main: false },
    { number: "+27820000002", main: true },
  ]
  const emails = [{ address: "a@example.com", main: true }]

  it("copies the row marked as default", () => {
    expect(defaultContactCopies({ phones, emails })).toEqual({
      phone: "+27820000002",
      email: "a@example.com",
    })
  })

  it("follows the default when it changes", () => {
    const changed = [
      { number: "+27820000001", main: true },
      { number: "+27820000002", main: false },
    ]
    expect(defaultContactCopies({ phones: changed })).toEqual({ phone: "+27820000001" })
  })

  it("uses the first row when none is marked, and clears the copy when none are left", () => {
    expect(defaultContactCopies({ phones: phones.map((p) => ({ ...p, main: false })) })).toEqual({
      phone: "+27820000001",
    })
    expect(defaultContactCopies({ phones: [], emails: [] })).toEqual({ phone: null, email: null })
  })

  it("leaves out a kind that was not sent", () => {
    expect(defaultContactCopies({ emails })).toEqual({ email: "a@example.com" })
    expect(defaultContactCopies({})).toEqual({})
  })
})

describe("nameMatchKey", () => {
  it("ignores case, outer spaces and repeated spaces", () => {
    expect(nameMatchKey({ firstName: "  Ann ", lastName: "VAN  der Merwe" })).toEqual(
      nameMatchKey({ firstName: "ann", lastName: "van der merwe" }),
    )
  })
  it("treats a missing name as empty", () => {
    expect(nameMatchKey({ firstName: "Ann", lastName: null })).toEqual({
      first: "ann",
      last: "",
      nickname: null,
    })
  })
  it("uses the nickname only when there is no first or last name", () => {
    expect(nameMatchKey({ nickname: " Bob " })).toEqual({ first: "", last: "", nickname: "bob" })
    expect(nameMatchKey({ firstName: "Ann", nickname: "Bob" }).nickname).toBeNull()
  })
})

describe("AddPersonSchema", () => {
  const add = (o: Record<string, string> = {}) =>
    v.safeParse(AddPersonSchema, { ...names, phone: "", email: "", ...o })

  it("accepts blank phone and email as null", () => {
    const result = add()
    expect(result.success).toBe(true)
    if (result.success) expect(result.output).toMatchObject({ phone: null, email: null })
  })
  it("normalises a phone number to E.164 and lower-cases an email", () => {
    const result = add({ phone: " 082 393 8947 ", email: " Ann@Example.COM " })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.output.phone).toBe("+27823938947")
      expect(result.output.email).toBe("ann@example.com")
    }
  })
  it("reports a bad phone number or email with the contact tabs' messages", () => {
    const result = add({ phone: "12", email: "nope" })
    expect(result.success).toBe(false)
    const messages = result.issues?.map((issue) => issue.message)
    expect(messages).toContain("Enter a valid phone number")
    expect(messages).toContain("Enter a valid email address")
  })
  it("still needs a name", () => {
    expect(add({ firstName: "", lastName: "" }).success).toBe(false)
  })
})

describe("PersonalSchema attendance", () => {
  const parse = (isActive: boolean, isAttendee: boolean) =>
    output(v.safeParse(PersonalSchema, { ...personal, isActive, isAttendee }))

  it("never leaves an inactive person an attendee", () => {
    expect(parse(false, true)).toMatchObject({ isActive: false, isAttendee: false })
  })

  it("leaves an active person's attendance alone", () => {
    expect(parse(true, true).isAttendee).toBe(true)
    expect(parse(true, false).isAttendee).toBe(false)
  })
})
