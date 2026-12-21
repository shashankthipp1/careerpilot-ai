import { server } from "../../server";
import { redirect } from "next/navigation";
export async function GET(r: Request) {
  const q = new URL(r.url).searchParams,
    code = q.get("code");
  if (code) {
    const { error } = await (await server()).auth.exchangeCodeForSession(code);
    if (!error) redirect(q.get("reset") === "1" ? "/auth/reset" : "/dashboard");
  }
  redirect("/auth");
}
