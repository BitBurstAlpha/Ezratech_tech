import type { Metadata } from "next";
import { SMEFinalSubmissionReview } from "@/components/sme/workspace/final-review/final-submission-review";
import { session } from "@/lib/packages/session";
import { notFound } from "next/navigation";
export const metadata: Metadata = { title: "Final Submission Review | EzraTech" };
export default async function SMEFinalReviewPage() { if ((await session())?.actor === "sme") notFound(); return <SMEFinalSubmissionReview />; }
