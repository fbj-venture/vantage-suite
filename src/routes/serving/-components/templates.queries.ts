import { queryOptions } from "@tanstack/react-query"

import { getServiceCopyPlan, getServicePlan } from "./create-services.fn"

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

export const servicePlanOptions = (templateId: string) =>
  queryOptions({
    queryKey: ["serving", "service-plan", templateId],
    queryFn: () => getServicePlan({ data: { templateId } }),
  })

export const serviceCopyPlanOptions = (serviceId: string) =>
  queryOptions({
    queryKey: ["serving", "service-copy-plan", serviceId],
    queryFn: () => getServiceCopyPlan({ data: { serviceId } }),
  })
