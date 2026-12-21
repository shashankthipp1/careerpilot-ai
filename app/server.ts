import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
export async function server() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (list) => {
          try {
            for (const c of list) jar.set(c.name, c.value, c.options);
          } catch {
            /* Server components cannot write cookies */
          }
        },
      },
    },
  );
}
