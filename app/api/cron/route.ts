import { admin, env, fail } from "../core";
import { sync } from "../gmail";
export const maxDuration = 60;
export async function GET(r: Request) {
  try {
    if (r.headers.get("authorization") !== "Bearer " + env("CRON_SECRET"))
      return new Response(null, { status: 401 });
    const db = admin();
    await db
      .from("request_limits")
      .delete()
      .lt("created_at", new Date(Date.now() - 86400000).toISOString())
      .throwOnError();
    const { data } = await db
      .from("integration_accounts")
      .select("user_id")
      .throwOnError();
    for (const { user_id } of data) {
      let Event = "Gmail checked";
      try {
        await sync(user_id);
      } catch {
        Event = "Sync failed. Retry or reconnect Gmail.";
      }
      await db
        .from("automation_logs")
        .insert({ user_id, data: { Event, Date: new Date().toISOString() } })
        .throwOnError();
    }
    return Response.json({ checked: data.length });
  } catch (e) {
    return fail(e);
  }
}
