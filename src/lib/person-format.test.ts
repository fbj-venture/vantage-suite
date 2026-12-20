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
  ageInYears,
  anniversaryWithYears,
  birthdateWithAge,
  yearsSince,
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

const today = { year: 2026, month: 6, day: 20 }

describe("ageInYears", () => {
  it("counts whole years, not yet a year older before the birthday", () => {
    expect(ageInYears({ birthYear: 1985, birthMonth: 6, birthDay: 21 }, today)).toBe(40)
    expect(ageInYears({ birthYear: 1985, birthMonth: 6, birthDay: 20 }, today)).toBe(41)
    expect(ageInYears({ birthYear: 1985, birthMonth: 1, birthDay: 1 }, today)).toBe(41)
  })

  it("is null without a full date, or for a birth date in the future", () => {
    expect(ageInYears({ birthYear: null, birthMonth: 6, birthDay: 20 }, today)).toBeNull()
    expect(ageInYears({ birthYear: null, birthMonth: null, birthDay: null }, today)).toBeNull()
    expect(ageInYears({ birthYear: 2027, birthMonth: 1, birthDay: 1 }, today)).toBeNull()
  })
})

describe("yearsSince", () => {
  it("counts whole years", () => {
    expect(yearsSince("2015-06-20", today)).toBe(11)
    expect(yearsSince("2015-06-21", today)).toBe(10)
  })

  it("is null when missing, malformed or in the future", () => {
    expect(yearsSince(null, today)).toBeNull()
    expect(yearsSince("soon", today)).toBeNull()
    expect(yearsSince("2030-01-01", today)).toBeNull()
  })
})

describe("birthdateWithAge", () => {
  it("adds the age after the date", () => {
    expect(birthdateWithAge({ birthYear: 1985, birthMonth: 3, birthDay: 14 }, today)).toBe(
      "14 March 1985 (age 41)",
    )
  })

  it("is just the date with no birth year, and nothing with no date", () => {
    const noYear = { birthYear: null, birthMonth: 3, birthDay: 14 }
    expect(birthdateWithAge(noYear, today)).toBe("14 March")
    expect(
      birthdateWithAge({ birthYear: null, birthMonth: null, birthDay: null }, today),
    ).toBeNull()
  })

  it("says under 1 year old for a baby", () => {
    expect(birthdateWithAge({ birthYear: 2026, birthMonth: 2, birthDay: 1 }, today)).toBe(
      "1 February 2026 (under 1 year old)",
    )
  })
})

describe("anniversaryWithYears", () => {
  it("adds the years married after the date", () => {
    expect(anniversaryWithYears("2015-06-20", today)).toBe("20 June 2015 (11 years married)")
    expect(anniversaryWithYears("2025-06-20", today)).toBe("20 June 2025 (1 year married)")
    expect(anniversaryWithYears("2026-01-10", today)).toBe("10 January 2026 (under 1 year married)")
  })

  it("is nothing without a date", () => {
    expect(anniversaryWithYears(null, today)).toBeNull()
  })
})
