import "server-only";
import { sql } from "drizzle-orm";
import { db } from "../db/client";

/** `select 1` for GET /api/health: proves the database answers and, run daily, keeps a free Supabase project awake. */
export async function pingDb(): Promise<void> {
  await db().execute(sql`select 1`);
}
