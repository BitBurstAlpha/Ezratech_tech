import { managementAdministrator, session } from "@/lib/packages/session";
import { deletionDatabase } from "@/lib/admin/deletion-connection";
import { deletionSchemaReady, validId } from "@/lib/admin/students";
import { fullDemoDeletionEnabled } from "@/lib/admin/demo-deletion";


export async function DELETE(
  request: Request,
  context: RouteContext<"/api/admin/students/[id]">,
) {
  const reply = (message: string, status: number) =>
    Response.json({ message }, { status });
  if (
    !process.env.DEMO_APP_ORIGIN ||
    request.headers.get("origin") !== process.env.DEMO_APP_ORIGIN
  )
    return reply("Open the configured admin site to continue.", 403);
  try {
    const admin = managementAdministrator(await session());
    if (!admin) return reply("Administrator sign-in required.", 403);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    if (!validId(id) || body?.confirmation !== "DELETE")
      return reply("Type DELETE to confirm.", 400);
    if (body?.operation !== "permanent-delete") return reply("Refresh the page and confirm permanent deletion.", 400);
    const result = await deletionDatabase().begin(async (sql) => {
      const [connection] = await sql`select current_user as role`;
      if (connection.role !== "ezra_admin_deletion") return "configuration";
      if (!(await deletionSchemaReady(sql))) return "migration";
      const [row] = fullDemoDeletionEnabled()
        ? await sql`select ezra_profiles.delete_demo_student_account(${id}::uuid,${admin}) as outcome`
        : await sql`select ezra_profiles.delete_student_account(${id}::uuid,${admin}) as outcome`;
      return row.outcome;
    });
    switch (result) {
      case "migration": return reply("Apply the permanent student deletion migration to enable this action.", 503);
      case "configuration": return reply("Administrator deletion is not configured.", 503);
      case "missing": return reply("This student account no longer exists.", 404);
      case "retained": return reply("Deletion blocked because payment, purchase or entitlement records require retention.", 409);
      case "deleted": return reply("Student account permanently deleted.", 200);
      default: throw Error("Unexpected database result.");
    }
  } catch {
    return reply(
      "Could not confirm deletion. Refresh the account before retrying.",
      500,
    );
  }
}
