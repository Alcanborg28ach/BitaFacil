import { redirect } from "next/navigation";
import { getCurrentSession } from "@/core/auth/session";

export default async function HomePage() {
  const session = await getCurrentSession();
  if (session) {
    redirect("/menu");
  }
  redirect("/login");
}
