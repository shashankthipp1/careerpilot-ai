import { createClient } from "@supabase/supabase-js";
import { server } from "../server";
import { NextResponse } from "next/server";
export function env(k: string) {
  const v = process.env[k];
  if (!v) throw new Issue("Configure " + k + " on the server", 503);
  return v;
}
export class Issue extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function admin() {
  return createClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export async function owner() {
  const {
    data: { user },
  } = await (await server()).auth.getUser();
  if (!user) throw new Issue("Sign in again", 401);
  return user.id;
}
export async function input(r: Request) {
  if (
    r.headers.get("origin") !== env("APP_URL") ||
    !r.headers.get("content-type")?.startsWith("application/json")
  )
    throw new Issue("Invalid request", 403);
  const body = await r.text();
  if (body.length > 60000) throw new Issue("Please shorten your text");
  return JSON.parse(body);
}
export function fail(e: unknown) {
  return NextResponse.json(
    {
      error:
        e instanceof Issue
          ? e.message
          : "Request failed. Check configuration and connection.",
    },
    { status: e instanceof Issue ? e.status : 500 },
  );
}
export async function limit(user_id: string, key: string) {
  const { error } = await admin()
    .from("request_limits")
    .insert({ user_id, data: { key: key + Math.floor(Date.now() / 5000) } });
  if (error) throw new Issue("Please retry in a few seconds", 429);
}
