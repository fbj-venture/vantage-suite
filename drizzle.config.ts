import { defineConfig } from "drizzle-kit"
import "varlock/auto-load"
import { ENV } from "varlock/env"

export default defineConfig({
  out: "./drizzle",
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: ENV.DATABASE_URL,
  },
  casing: "snake_case",
})
