import { createServerClient } from "@supabase/ssr";
import { NextResponse, NextRequest } from "next/server";
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const db = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (items) => {
          for (const i of items) req.cookies.set(i.name, i.value);
          res = NextResponse.next({ request: req });
          for (const i of items) res.cookies.set(i.name, i.value, i.options);
        },
      },
    },
  );
  await db.auth.getUser();
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
export const config = {
  matcher: ["/dashboard/:path*", "/api/mail/:path*", "/api/write"],
};
