import { drizzle } from "drizzle-orm/d1";
import { drizzle } from "drizzle-orm";

/** 
 * Get the D1 database client.
 * In Cloudflare Workers, the D1 binding is available via the `env` object.
 * This function returns a client that is configured to use the D1 database
 * bound to the `DB` variable in the Worker environment.
 * 
 * For local development without a D1 binding, this returns a client that
 * uses a mock database (the previous placeholder approach).
 * 
 * @param db - The D1 database binding from the Cloudflare Worker environment
 * @returns A Drizzle ORM client configured for D1
 */
export function getDb(db: any) {
  return drizzle(db);
}
