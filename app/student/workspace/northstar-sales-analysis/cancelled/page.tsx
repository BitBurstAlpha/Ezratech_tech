import { ClosedProjectPage } from "@/components/projects/closure/closed-project";
import { session } from "@/lib/packages/session";
import { notFound } from "next/navigation";
export default async function Page() { if ((await session())?.actor === "student") notFound(); return <ClosedProjectPage role="student" />; }
