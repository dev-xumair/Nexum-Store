import type { Config } from "drizzle-kit";

export default {
  schema: "./src/server/db/schema.ts",
  out: "./drizzle/migrations",
  driver: "d1",
  dbConsole: {
    url: "https://dash.cloudflare.com",
  },
} satisfies Config;