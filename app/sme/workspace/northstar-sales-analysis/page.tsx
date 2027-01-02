import type { Metadata } from "next";
import { SMEProjectWorkspace } from "@/components/sme/workspace/sme-project-workspace";
import { session } from "@/lib/packages/session";
import { notFound } from "next/navigation";
export const metadata: Metadata = { title: "SME Project Workspace | EzraTech" };
export default async function SMEWorkspacePage() { if ((await session())?.actor === "sme") notFound(); return <SMEProjectWorkspace />; }
