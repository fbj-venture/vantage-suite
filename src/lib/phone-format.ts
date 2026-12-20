// Country calling codes that are two digits long, outside the one-digit codes (1 and 7). Every other
// code that starts with 2, 3, 4, 5, 6, 8 or 9 is three digits. This follows the ITU numbering plan and
// covers the countries people are likely to have; it does not need a phone number library.
const TWO_DIGIT_COUNTRY_CODES = new Set([
  "20",
  "27",
  "30",
  "31",
  "32",
  "33",
  "34",
  "36",
  "39",
  "40",
  "41",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
  "49",
  "51",
  "52",
  "53",
  "54",
  "55",
  "56",
  "57",
  "58",
  "60",
  "61",
  "62",
  "63",
  "64",
  "65",
  "66",
  "81",
  "82",
  "84",
  "86",
  "90",
  "91",
  "92",
  "93",
  "94",
  "95",
  "98",
])

/** How many digits long the country calling code at the start of these digits is. */
function countryCodeLength(digits: string) {
  if (digits.startsWith("1") || digits.startsWith("7")) return 1
  return TWO_DIGIT_COUNTRY_CODES.has(digits.slice(0, 2)) ? 2 : 3
}

/**
 * Splits digits into groups of three, ending with a group of three or four. When the digits do not
 * divide evenly, one earlier group is two digits, so that no group is left with just one or two.
 */
function groupsOfThree(digits: string) {
  const groups: string[] = []
  let rest = digits
  while (rest.length > 4) {
    const take = rest.length === 5 ? 2 : 3
    groups.push(rest.slice(0, take))
    rest = rest.slice(take)
  }
  if (rest) groups.push(rest)
  return groups
}

/**
 * A phone number for display.
 *
 * - Starting with "+" it is international: "+", the country code, then the rest in groups.
 *   South African numbers (+27) are grouped the way they are written there, "+27 82 393 8947";
 *   others in groups of three ending with three or four digits, "+1 555 123 4567".
 * - Otherwise it is a local number, with a space after the first and second 3 digits:
 *   "0823938947" becomes "082 393 8947".
 *
 * Spaces, dashes, dots and brackets in the input are ignored. Anything else (letters, an
 * extension) means it is not a plain number, so it is returned as given, trimmed.
 */
export function formatPhoneNumber(raw: string) {
  const text = raw.trim()
  const compact = text.replace(/[\s().-]/g, "")
  if (!/^\+?\d+$/.test(compact)) return text

  const digits = compact.replace(/\D/g, "")

  if (compact.startsWith("+")) {
    const length = countryCodeLength(digits)
    const country = digits.slice(0, length)
    const national = digits.slice(length)
    const groups =
      country === "27" && national.length === 9
        ? [national.slice(0, 2), national.slice(2, 5), national.slice(5)]
        : groupsOfThree(national)
    return ["+" + country, ...groups].join(" ")
  }

  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)].filter(Boolean).join(" ")
}
