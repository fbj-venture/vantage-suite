/** Each service's roles together, in the order the services first appear. */
export function groupByService<T extends { serviceId: string }>(roles: T[]) {
  const services = new Map<string, T[]>()
  for (const role of roles) {
    const found = services.get(role.serviceId)
    if (found) found.push(role)
    else services.set(role.serviceId, [role])
  }
  return [...services.values()]
}
