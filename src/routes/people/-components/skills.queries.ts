import { queryOptions } from "@tanstack/react-query"

import { getPersonSkills, searchBySkills, suggestSkills } from "./skills.fn"

/** Every skill query starts with this, so one change to anyone's skills refetches them all. */
export const SKILLS_KEY = ["people", "skills"] as const

export const personSkillsOptions = (personId: string) =>
  queryOptions({
    queryKey: [...SKILLS_KEY, "of", personId],
    queryFn: () => getPersonSkills({ data: { personId } }),
    staleTime: 30_000,
  })

export const skillSuggestionsOptions = (text: string) =>
  queryOptions({
    queryKey: [...SKILLS_KEY, "suggest", text],
    queryFn: () => suggestSkills({ data: { text } }),
    staleTime: 30_000,
  })

export const skillSearchOptions = (skillIds: string[], includeInactive: boolean) =>
  queryOptions({
    queryKey: [...SKILLS_KEY, "search", skillIds, includeInactive],
    queryFn: () => searchBySkills({ data: { skillIds, includeInactive } }),
    staleTime: 30_000,
  })
