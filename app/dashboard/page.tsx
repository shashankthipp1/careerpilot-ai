import { server } from "../server";
import { redirect } from "next/navigation";
import Workspace from "./workspace";
export default async function Dashboard() {
  const db = await server(),
    {
      data: { user },
    } = await db.auth.getUser();
  if (!user) redirect("/auth");
  return (
    <Workspace
      email={user.email || ""}
      geminiReady={Boolean(process.env.GEMINI_API_KEY)}
    />
  );
}
