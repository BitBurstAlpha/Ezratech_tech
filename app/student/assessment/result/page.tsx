import type { Metadata } from "next";
import { AssessmentPortal } from "@/components/student/assessment/assessment-portal";
export const metadata: Metadata = { title: "Assessment Review Complete | EzraTech" };
export default function Page() { return <AssessmentPortal result />; }
