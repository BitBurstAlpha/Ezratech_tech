import type { Metadata } from "next";
import { AssessmentPortal } from "@/components/student/assessment/assessment-portal";
export const metadata: Metadata = { title: "Skills Assessment | EzraTech", description: "Explore your practical capabilities through EzraTech's simulated student skills assessment." };
export default function Page() { return <AssessmentPortal />; }
