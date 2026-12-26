import { queryOptions } from "@tanstack/react-query"

import { getTemplate, listTemplates, searchTemplatePeople } from "./templates.fn"

export const templatesOptions = queryOptions({
  queryKey: ["serving", "templates"],
  queryFn: () => listTemplates(),
})

export const templateOptions = (templateId: string) =>
  queryOptions({
    queryKey: ["serving", "template", templateId],
    queryFn: () => getTemplate({ data: { templateId } }),
  })

export const templatePeopleOptions = (text: string) =>
  queryOptions({
    queryKey: ["serving", "template-people", text],
    queryFn: () => searchTemplatePeople({ data: { text } }),
  })
