import { describe, expect, it } from "vite-plus/test"

import { groupByService } from "./group-by-service"

describe("groupByService", () => {
  it("keeps each service's roles together, in the order the services first appear", () => {
    const role = (serviceId: string, id: number) => ({ serviceId, id })
    expect(groupByService([role("a", 1), role("b", 2), role("a", 3)])).toEqual([
      [role("a", 1), role("a", 3)],
      [role("b", 2)],
    ])
  })
})
