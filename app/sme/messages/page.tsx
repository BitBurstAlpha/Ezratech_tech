import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { session } from "@/lib/packages/session";
import { SMEMessages } from "@/components/sme/messages/sme-messages";
export const metadata: Metadata = { title: "SME Messages | EzraTech" };
export default async function SMEMessagesPage() {
  if ((await session())?.actor === "sme") redirect("/sme/dashboard");
  return <SMEMessages />;
}
