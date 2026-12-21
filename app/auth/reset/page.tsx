"use client";
import { useRouter } from "next/navigation";
import { client } from "../../client";
export default function Reset() {
  const router = useRouter();
  return (
    <main>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const { error } = await client().auth.updateUser({
            password: String(new FormData(e.currentTarget).get("password")),
          });
          if (error) alert(error.message);
          else router.replace("/dashboard");
        }}
      >
        <label>
          New password
          <input name="password" minLength={8} required type="password" />
        </label>
        <button>Update password</button>
      </form>
    </main>
  );
}
