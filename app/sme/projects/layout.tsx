import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { session } from "@/lib/packages/session";
export default async function ProjectsLayout({ children }: { children: ReactNode }) {
  if ((await session())?.actor === "sme") redirect("/sme/dashboard");
  return children;
}
