import { admin, env, Issue } from "./core";
import type { Fields } from "../model";
export const base = "https://gmail.googleapis.com/gmail/v1/users/me";
export const callback = () => env("APP_URL") + "/api/mail/callback";
export async function token(args: Fields) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      ...args,
      client_id: env("GOOGLE_CLIENT_ID"),
      client_secret: env("GOOGLE_CLIENT_SECRET"),
    }),
  });
  if (!res.ok) throw new Issue("Reconnect Gmail and grant both permissions");
  return res.json();
}
export async function gmail(access: string, path: string, body?: object) {
  for (let i = 0; ; i++) {
    const r = await fetch(base + path, {
      headers: {
        Authorization: "Bearer " + access,
        "Content-Type": "application/json",
      },
      ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    });
    if (r.ok) return r.json();
    if (body || i >= 2 || r.status < 429)
      throw new Issue(
        "Gmail request failed. Check Gmail before retrying or reconnect your account.",
        502,
      );
    await new Promise((done) => setTimeout(done, 500 * 2 ** i));
  }
}
export async function account(uid: string) {
  const { data, error } = await admin()
    .from("integration_accounts")
    .select("data")
    .eq("user_id", uid)
    .maybeSingle();
  if (error) throw error;
  return data?.data;
}
export async function access(uid: string) {
  const a = await account(uid);
  if (!a) throw new Issue("Connect Gmail first");
  return (
    await token({ grant_type: "refresh_token", refresh_token: a.refresh })
  ).access_token;
}
type Message = {
  id: string;
  internalDate: string;
  labelIds: string[];
  snippet: string;
  payload: { headers: { name: string; value: string }[] };
};
export async function sync(uid: string) {
  const db = admin(),
    key = await access(uid);
  const { data, error } = await db
    .from("email_outreach")
    .select("id,data")
    .eq("user_id", uid)
    .eq("data->>Status", "Sent")
    .order("updated_at")
    .limit(30);
  if (error) throw error;
  for (const row of data) {
    const v = row.data,
      thread = await gmail(
        key,
        "/threads/" +
          encodeURIComponent(v.thread) +
          "?format=metadata&metadataHeaders=From",
      );
    const messages: Message[] = thread.messages,
      original = messages.find((m) => m.id === v.gmailId);
    if (!original) continue;
    const reply = messages.find(
      (m) =>
        Number(m.internalDate) > Number(original.internalDate) &&
        !m.labelIds?.includes("SENT") &&
        m.payload.headers.some(
          (h) =>
            h.name.toLowerCase() === "from" &&
            (h.value.match(/<([^>]+)>/)?.[1] || h.value)
              .trim()
              .toLowerCase() === v.Email.toLowerCase(),
        ),
    );
    await db
      .from("email_outreach")
      .update({
        data: reply
          ? {
              ...v,
              Status: "Replied",
              reply: reply.snippet || "Received in Gmail",
            }
          : v,
      })
      .eq("id", row.id)
      .eq("user_id", uid)
      .eq("data->>Status", "Sent")
      .throwOnError();
  }
}
