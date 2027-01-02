import { requireMarketplace } from "@/lib/learning/access";
import type { Metadata } from "next";
import { StudentMatchingPage } from "@/components/student/projects/availability/student-matching-page";
import { notFound } from "next/navigation";
export const metadata: Metadata = { title: "Project Matching Status | EzraTech" };
export default async function NoMatchPage() {
  if ((await requireMarketplace()).actor === "student") notFound();
 return <StudentMatchingPage />; }
