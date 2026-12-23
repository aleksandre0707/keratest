import { execFileSync } from "node:child_process";

// Direct access to the local database, for what only the shop's admin can do
// (creating an offer, answering a request) until the admin panel exists.
// Works wherever `supabase start` runs the stack in Docker, CI included.
const CONTAINER = "supabase_db_kera-shop";

/** Runs SQL as the database owner and returns psql's unaligned output. */
export function sql(query: string): string {
  return execFileSync(
    "docker",
    [
      "exec",
      "-i",
      CONTAINER,
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-tA",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    // Sent on stdin so non-ASCII text survives every shell.
    { input: query, encoding: "utf8" },
  ).trim();
}

/** Quotes a value as an SQL string literal. */
export const lit = (value: string) => `'${value.replaceAll("'", "''")}'`;
