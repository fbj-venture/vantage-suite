import { describe, expect, it } from "vite-plus/test"

import {
  capitalise,
  formatBirthdate,
  formatDateOnly,
  fullName,
  mailtoHref,
  mapsHref,
  shortName,
  telHref,
  whatsappHref,
} from "./person-format"

describe("formatBirthdate", () => {
  it("shows the year when known", () => {
    expect(formatBirthdate({ birthYear: 1985, birthMonth: 3, birthDay: 14 })).toBe("14 March 1985")
  })

  it("leaves the year out when it is not known", () => {
    expect(formatBirthdate({ birthYear: null, birthMonth: 12, birthDay: 1 })).toBe("1 December")
  })

  it("gives null with no birthdate", () => {
    expect(formatBirthdate({ birthYear: null, birthMonth: null, birthDay: null })).toBeNull()
  })

  it("keeps 29 February", () => {
    expect(formatBirthdate({ birthYear: null, birthMonth: 2, birthDay: 29 })).toBe("29 February")
  })
})

describe("formatDateOnly", () => {
  it("formats a date as written, with no time zone shift", () => {
    expect(formatDateOnly("2015-06-20")).toBe("20 June 2015")
    expect(formatDateOnly("2020-01-01")).toBe("1 January 2020")
  })

  it("gives null for nothing or nonsense", () => {
    expect(formatDateOnly(null)).toBeNull()
    expect(formatDateOnly("soon")).toBeNull()
  })
})

describe("shortName", () => {
  it("is the first name and surname", () => {
    expect(shortName({ firstName: "Robert", nickname: null, lastName: "Jones" })).toBe(
      "Robert Jones",
    )
  })

  it("uses the nickname instead of the first name when there is one", () => {
    expect(shortName({ firstName: "Robert", nickname: "Bob", lastName: "Jones" })).toBe("Bob Jones")
  })

  it("copes with missing parts", () => {
    expect(shortName({ firstName: "Ann", nickname: null, lastName: null })).toBe("Ann")
    expect(shortName({ firstName: null, nickname: "Bob", lastName: "Jones" })).toBe("Bob Jones")
    expect(shortName({ firstName: null, nickname: null, lastName: null })).toBe("Unnamed")
  })
})

describe("fullName", () => {
  it('is prefix, first, middle, "nickname" and surname, in that order', () => {
    expect(
      fullName({
        prefix: "Mr",
        firstName: "Robert",
        nickname: "Bob",
        middleName: "James",
        lastName: "Jones",
      }),
    ).toBe('Mr Robert James "Bob" Jones')
  })

  it("leaves out the parts that are not set", () => {
    expect(
      fullName({
        prefix: null,
        firstName: "Ann",
        nickname: null,
        middleName: null,
        lastName: "Smith",
      }),
    ).toBe("Ann Smith")
  })

  it("copes with a name that is only a nickname, or nothing", () => {
    expect(
      fullName({
        prefix: null,
        firstName: null,
        nickname: "Bob",
        middleName: null,
        lastName: null,
      }),
    ).toBe('"Bob"')
    expect(
      fullName({ prefix: null, firstName: null, nickname: null, middleName: null, lastName: null }),
    ).toBe("Unnamed")
  })
})

describe("capitalise", () => {
  it("capitalises, and passes nothing through as null", () => {
    expect(capitalise("married")).toBe("Married")
    expect(capitalise(null)).toBeNull()
  })
})

describe("mailtoHref", () => {
  it("makes a mailto link", () => {
    expect(mailtoHref(" ann@example.com ")).toBe("mailto:ann@example.com")
  })
})

describe("telHref", () => {
  it("keeps only the digits and a leading plus", () => {
    expect(telHref("+27 82 393 8947")).toBe("tel:+27823938947")
    expect(telHref("(011) 555-0100")).toBe("tel:0115550100")
  })
})

describe("mapsHref", () => {
  const lines = ["12 Oak Street", "Randburg", "2194"]

  it("searches Google Maps for the address on non-Apple devices", () => {
    expect(mapsHref(lines, false)).toBe(
      "https://www.google.com/maps/search/?api=1&query=12%20Oak%20Street%2C%20Randburg%2C%202194",
    )
  })

  it("searches Apple Maps on Apple devices", () => {
    expect(mapsHref(lines, true)).toBe(
      "https://maps.apple.com/?q=12%20Oak%20Street%2C%20Randburg%2C%202194",
    )
  })

  it("escapes characters that would break the link", () => {
    expect(mapsHref(["Flat 2 & 3", "A/B"], false)).toContain("Flat%202%20%26%203%2C%20A%2FB")
  })
})

describe("whatsappHref", () => {
  it("opens a chat using the international number, digits only", () => {
    expect(whatsappHref("+27823938947")).toBe("https://wa.me/27823938947")
    expect(whatsappHref("+27 82 393 8947")).toBe("https://wa.me/27823938947")
  })

  it("is null for a number without a country code, which WhatsApp cannot place", () => {
    expect(whatsappHref("0823938947")).toBeNull()
  })

  it("is null for text that is not a number", () => {
    expect(whatsappHref("n/a")).toBeNull()
    expect(whatsappHref("+27 ext 5")).toBeNull()
  })
})
