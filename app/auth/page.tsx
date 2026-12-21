"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { client } from "../client";
import { useState } from "react";
export default function Auth() {
  const router = useRouter();
  const [msg, set] = useState("");
  return (
    <main className="max-w-lg">
      <Link href="/">← CareerPilot AI</Link>
      <section>
        <h1>Welcome</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget),
              email = String(form.get("email")),
              password = String(form.get("password")),
              action = (e.nativeEvent as SubmitEvent).submitter?.id,
              auth = client().auth;
            set("Working…");
            try {
              const result =
                action === "reset"
                  ? await auth.resetPasswordForEmail(email, {
                      redirectTo: location.origin + "/auth/callback?reset=1",
                    })
                  : action === "signup"
                    ? await auth.signUp({
                        email,
                        password,
                        options: {
                          emailRedirectTo: location.origin + "/auth/callback",
                        },
                      })
                    : await auth.signInWithPassword({ email, password });
              if (result.error) return set(result.error.message);
              if ("session" in result.data && result.data.session)
                router.replace("/dashboard");
              else set("Check your email for a link.");
            } catch {
              set("Connection failed. Please retry.");
            }
          }}
        >
          <label>
            Email
            <input name="email" type="email" required />
          </label>
          <label>
            Password
            <input name="password" type="password" minLength={8} required />
          </label>
          <div className="row">
            <button>Sign in</button>
            <button id="signup" className="soft">
              Create account
            </button>
          </div>
          <button className="soft mt-4" id="reset" formNoValidate>
            Send password reset link
          </button>
          <output>{msg}</output>
        </form>
      </section>
    </main>
  );
}
