import { NextResponse, NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { admin, env, fail, input, Issue, limit, owner } from "../../core";
import { access, account, callback, gmail, sync, token } from "../../gmail";
export async function GET(r: NextRequest) {
  try {
    const uid = await owner(),
      state = randomUUID(),
      url = r.nextUrl;
    if (url.pathname.endsWith("/connect")) {
      if (
        !process.env.GOOGLE_CLIENT_ID?.trim() ||
        !process.env.GOOGLE_CLIENT_SECRET?.trim()
      )
        return NextResponse.redirect(env("APP_URL") + "/dashboard?gmail=setup");
      const params = new URLSearchParams({
        client_id: env("GOOGLE_CLIENT_ID"),
        response_type: "code",
        redirect_uri: callback(),
        scope:
          "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send",
        access_type: "offline",
        prompt: "consent",
        state,
      });
      const res = NextResponse.redirect(
        "https://accounts.google.com/o/oauth2/v2/auth?" + params,
      );
      res.cookies.set("gmail_state", uid + state, {
        httpOnly: true,
        secure: callback().startsWith("https"),
        sameSite: "lax",
        maxAge: 600,
        path: "/api/mail",
      });
      return res;
    }
    const code = url.searchParams.get("code"),
      s = url.searchParams.get("state");
    if (
      !url.pathname.endsWith("/callback") ||
      !s ||
      !code ||
      r.cookies.get("gmail_state")?.value !== uid + s
    )
      throw new Issue("Gmail consent cancelled or expired");
    const a = await token({
      code,
      grant_type: "authorization_code",
      redirect_uri: callback(),
    });
    if (
      !a.refresh_token ||
      !a.scope.includes("gmail.send") ||
      !a.scope.includes("gmail.readonly")
    )
      throw new Issue("Grant both Gmail permissions");
    const profile = await gmail(a.access_token, "/profile");
    await admin()
      .from("integration_accounts")
      .upsert(
        {
          user_id: uid,
          data: { email: profile.emailAddress, refresh: a.refresh_token },
        },
        { onConflict: "user_id" },
      )
      .throwOnError();
    const res = NextResponse.redirect(
      env("APP_URL") + "/dashboard?gmail=Connected",
    );
    res.cookies.set("gmail_state", "", { path: "/api/mail", maxAge: 0 });
    return res;
  } catch (e) {
    if (e instanceof Issue && e.status === 401)
      return NextResponse.redirect(new URL("/auth", r.url));
    return NextResponse.redirect(new URL("/dashboard?gmail=retry", r.url));
  }
}
export async function POST(r: NextRequest) {
  try {
    const uid = await owner(),
      body = await input(r),
      action = r.nextUrl.pathname.split("/").pop(),
      db = admin(),
      ok = () => Response.json({ ok: true });
    if (action === "status")
      return Response.json({
        email: (await account(uid))?.email,
        configured: Boolean(
          process.env.GOOGLE_CLIENT_ID?.trim() &&
          process.env.GOOGLE_CLIENT_SECRET?.trim(),
        ),
      });
    if (action === "disconnect") {
      await db
        .from("integration_accounts")
        .delete()
        .eq("user_id", uid)
        .throwOnError();
      return ok();
    }
    if (action === "sync") {
      await limit(uid, "sync");
      await sync(uid);
      return ok();
    }
    const { id, data: v } = body,
      table = "email_outreach";
    if (id && !/^[a-f0-9-]{36}$/.test(id)) throw new Issue("Invalid ID");
    const old = id
      ? (
          await db
            .from(table)
            .select("data")
            .eq("id", id)
            .eq("user_id", uid)
            .single()
            .throwOnError()
        ).data?.data
      : null;
    if (action === "draft") {
      if (body.remove && id) {
        await db
          .from(table)
          .delete()
          .eq("user_id", uid)
          .eq("id", id)
          .throwOnError();
        return ok();
      }
      if (
        !v ||
        typeof v.Email !== "string" ||
        !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v.Email) ||
        typeof v.Message !== "string" ||
        !v.Message.trim() ||
        typeof v.Subject !== "string" ||
        /[\r\n]/.test(v.Subject)
      )
        throw new Issue("Check email and message");
      const data =
        old && old.Status !== "Draft"
          ? { ...old, Status: v.Status === "Closed" ? "Closed" : old.Status }
          : {
              Email: v.Email,
              Recruiter: String(v.Recruiter || ""),
              Subject: v.Subject,
              Message: v.Message,
              Status: v.Status === "Closed" ? "Closed" : "Draft",
              "Next follow-up": String(v["Next follow-up"] || ""),
            };
      if (id)
        await db
          .from(table)
          .update({ data })
          .eq("user_id", uid)
          .eq("id", id)
          .eq("data->>Status", old.Status)
          .throwOnError();
      else await db.from(table).insert({ user_id: uid, data }).throwOnError();
      return ok();
    }
    if (
      action !== "send" ||
      body.approved !== true ||
      old?.Status !== "Draft" ||
      !isDeepStrictEqual(old, v)
    )
      throw new Issue("Reload and review the current draft");
    await limit(uid, "send");
    const key = await access(uid);
    const { error } = await db
      .from("send_claims")
      .insert({ user_id: uid, data: { key: id } });
    if (error)
      throw new Issue(
        "Send already attempted. Check Gmail before creating another draft.",
        409,
      );
    const raw = Buffer.from(
      [
        "To: " + old.Email,
        "Subject: =?UTF-8?B?" +
          Buffer.from(old.Subject).toString("base64") +
          "?=",
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8",
        "Content-Transfer-Encoding: base64",
        "",
        Buffer.from(old.Message).toString("base64"),
      ].join("\r\n"),
    ).toString("base64url");
    const sent = await gmail(key, "/messages/send", { raw });
    await db
      .from(table)
      .update({
        data: {
          ...old,
          Status: "Sent",
          sent: new Date().toISOString(),
          thread: sent.threadId,
          gmailId: sent.id,
        },
      })
      .eq("id", id)
      .eq("user_id", uid)
      .select()
      .single()
      .throwOnError();
    return ok();
  } catch (e) {
    return fail(e);
  }
}
