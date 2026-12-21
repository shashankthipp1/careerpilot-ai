import { admin, env, fail } from "../core";
import { sync } from "../gmail";
export const maxDuration = 60;
export async function GET(r: Request) {
  try {
    if (r.headers.get("authorization") !== "Bearer " + env("CRON_SECRET"))
      return new Response(null, { status: 401 });
    if (new URL(r.url).searchParams.get("check") === "gemini") {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
        {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(25000),
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env("GEMINI_API_KEY"),
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: "Write one short professional sentence." }],
            },
            contents: [
              {
                role: "user",
                parts: [
                  { text: "Thank a recruiter for a Data Analyst interview." },
                ],
              },
            ],
            generationConfig: { maxOutputTokens: 1200 },
          }),
        },
      );
      const result = await response.json();
      const candidate = result.candidates?.[0];
      const ok =
        response.ok &&
        candidate?.finishReason === "STOP" &&
        candidate.content?.parts?.some(
          (part: { thought?: boolean; text?: string }) =>
            !part.thought && part.text?.trim(),
        );
      return Response.json(
        {
          ok: Boolean(ok),
          status: response.status,
          code: result.error?.status,
          reason: result.error?.details?.[0]?.reason,
          finish: candidate?.finishReason,
        },
        { status: ok ? 200 : 502, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (new URL(r.url).searchParams.get("check") === "openai") {
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env("OPENAI_API_KEY"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          input: "Reply with exactly the word ready.",
          max_output_tokens: 16,
          store: false,
        }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json();
      const ok =
        response.ok &&
        result.status === "completed" &&
        result.output?.some(
          (entry: { type: string }) => entry.type === "message",
        );
      return Response.json(
        { ok: Boolean(ok), status: response.status, code: result.error?.code },
        { status: ok ? 200 : 502, headers: { "Cache-Control": "no-store" } },
      );
    }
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
