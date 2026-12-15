import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { session } from "@/lib/packages/session";

export default async function SMELayout({ children }: { children: ReactNode }) {
  const actor = await session();
  if (actor?.role !== "sme") redirect("/sme/sign-in");
  return children;
}
