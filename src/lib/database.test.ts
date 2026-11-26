import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

describe("permissões reais de PostgreSQL", () => {
  it("isola casas, protege autor e resgata convite somente uma vez", async () => {
    const db = new PGlite();
    try {
      await db.exec(
        `create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`,
      );
      await db.exec(readFileSync("supabase/schema.sql", "utf8"));
      await db.exec(readFileSync("supabase/tests/access.sql", "utf8"));
      await db.exec(readFileSync("supabase/tests/production-isolation.sql", "utf8"));
      expect(
        (await db.query("select count(*)::int as count from public.households"))
          .rows,
      ).toEqual([{ count: 0 }]);
    } finally {
      await db.close();
    }
  }, 30000);
});
