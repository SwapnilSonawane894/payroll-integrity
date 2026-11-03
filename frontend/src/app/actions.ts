"use server";

import { redirect } from "next/navigation";
import { clearSession } from "@/lib/session";

export async function logoutAction(): Promise<never> {
  await clearSession();
  redirect("/login");
}
