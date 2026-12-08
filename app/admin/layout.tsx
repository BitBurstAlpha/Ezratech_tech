import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/admin/access";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <div className="min-h-screen bg-section">{children}</div>;
}
