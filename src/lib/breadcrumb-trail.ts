/** The pages that have pages under them, each with its label and the page it is itself under. */
const PARENTS = {
  "/people": { label: "People Dashboard", within: undefined },
  "/serving": { label: "Serving", within: undefined },
  "/serving/templates": { label: "Templates", within: "/serving" },
} as const

export type ParentPage = keyof typeof PARENTS

/** The crumbs leading down to a page's parent, outermost first, so no level is left out. */
export function breadcrumbTrail(to: ParentPage): { to: ParentPage; label: string }[] {
  const { label, within } = PARENTS[to]
  return [...(within ? breadcrumbTrail(within) : []), { to, label }]
}
