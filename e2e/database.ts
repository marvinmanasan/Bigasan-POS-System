import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

export type User = { id: string; anonymous: boolean };

/** A local PostgreSQL with the project's own SQL files, for tests only. */
export async function openDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.jwt() returns jsonb language sql stable as
      'select nullif(current_setting(''request.jwt.claims'', true), '''')::jsonb';
    create function auth.uid() returns uuid language sql stable as
      'select (auth.jwt()->>''sub'')::uuid';
    grant usage on schema auth to anon, authenticated;
    grant execute on all functions in schema auth to anon, authenticated;
  `);
  const folder = new URL("../supabase/migrations/", import.meta.url);
  for (const name of (await readdir(folder)).sort())
    await db.exec(await readFile(new URL(name, folder), "utf8"));

  /** Calls a function as Supabase does for a signed-in user, or for nobody. */
  const rpc = (
    user: User | null,
    name: string,
    values: Record<string, unknown> = {},
  ) =>
    db.transaction(async (tx) => {
      await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
      await tx.query("select set_config('request.jwt.claims', $1, true)", [
        user
          ? JSON.stringify({ sub: user.id, is_anonymous: user.anonymous })
          : "",
      ]);
      const keys = Object.keys(values);
      const { rows } = await tx.query<{ result: unknown }>(
        `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join()}) as result`,
        Object.values(values),
      );
      return rows[0].result;
    });
  const addUser = (id: string) =>
    db.query("insert into auth.users values ($1)", [id]);
  return { db, rpc, addUser, close: () => db.close() };
}
