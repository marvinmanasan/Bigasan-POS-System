// A small stand-in for Supabase, for the browser tests of a shared shop.
// Sign-in is simplified. The database runs the project's own SQL files.
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { openDatabase, type User } from "./database.ts";

const port = Number(process.env.CLOUD_PORT ?? 4198);
const { rpc, addUser } = await openDatabase();
const accounts = new Map<string, { password: string; user: User }>();
const users = new Map<string, User>();

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
function session(user: User, email?: string) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const token = [
    encode({ alg: "HS256", typ: "JWT" }),
    encode({ sub: user.id, exp: expires, is_anonymous: user.anonymous }),
    "test",
  ].join(".");
  users.set(token, user);
  return {
    access_token: token,
    refresh_token: randomUUID(),
    token_type: "bearer",
    expires_in: 3600,
    expires_at: expires,
    user: {
      id: user.id,
      email,
      aud: "authenticated",
      role: "authenticated",
      is_anonymous: user.anonymous,
      identities: [{ id: user.id }],
      app_metadata: {},
      user_metadata: {},
      created_at: new Date().toISOString(),
    },
  };
}

createServer(async (request, response) => {
  const send = (status: number, body?: unknown) => {
    response.writeHead(status, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers":
        request.headers["access-control-request-headers"] ?? "*",
      "Access-Control-Allow-Methods": "*",
      "Access-Control-Expose-Headers": "*",
      "Content-Type": "application/json",
    });
    response.end(body === undefined ? "" : JSON.stringify(body));
  };
  if (request.method === "OPTIONS") return send(200);
  try {
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part as Buffer);
    const body = JSON.parse(Buffer.concat(parts).toString() || "{}");
    const { pathname, searchParams } = new URL(request.url!, "http://cloud");
    if (pathname === "/auth/v1/signup") {
      const known = accounts.get(body.email);
      if (known)
        return send(422, {
          code: "user_already_exists",
          error_code: "user_already_exists",
          msg: "User already registered",
        });
      const user = { id: randomUUID(), anonymous: !body.email };
      await addUser(user.id);
      if (body.email) accounts.set(body.email, { ...body, user });
      return send(200, session(user, body.email));
    }
    if (
      pathname === "/auth/v1/token" &&
      searchParams.get("grant_type") === "password"
    ) {
      const known = accounts.get(body.email);
      return known?.password === body.password
        ? send(200, session(known!.user, body.email))
        : send(400, {
            code: "invalid_credentials",
            error_code: "invalid_credentials",
            msg: "Invalid login credentials",
          });
    }
    if (pathname === "/auth/v1/logout") return send(204);
    if (pathname.startsWith("/rest/v1/rpc/")) {
      const token = request.headers.authorization?.replace("Bearer ", "") ?? "";
      const values = Object.fromEntries(
        Object.entries(body).map(([key, value]) => [
          key,
          typeof value === "object" ? JSON.stringify(value) : value,
        ]),
      );
      const name = pathname.split("/").at(-1)!;
      return send(
        200,
        (await rpc(users.get(token) ?? null, name, values)) ?? null,
      );
    }
    return send(pathname === "/" ? 200 : 404, {});
  } catch (error) {
    return send(400, { message: String(error) });
  }
}).listen(port, () => console.log("Test cloud on " + port));
