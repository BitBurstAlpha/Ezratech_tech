import { redirect } from "next/navigation";
import { session } from "@/lib/packages/session";
import type { Metadata } from "next";
import { AssessmentPortal } from "@/components/student/assessment/assessment-portal";
export const metadata: Metadata = { title: "Skills Assessment | EzraTech", description: "Explore your practical capabilities through EzraTech's simulated student skills assessment." };
export default async function Page() {
  if ((await session())?.role !== "student") redirect("/student/sign-in?returnTo=/student/assessment");
  return <AssessmentPortal />;
}
