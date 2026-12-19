import { drizzle } from "drizzle-orm/node-postgres"
import { ENV } from "varlock/env"

import * as schema from "./schema.ts"

export const db = drizzle({
  connection: ENV.DATABASE_URL,
  schema,
  casing: "snake_case",
})
