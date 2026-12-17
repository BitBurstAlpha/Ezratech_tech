import { NextResponse } from "next/server";
import { getSupervisor, updateSupervisor, removeSupervisor, supervisorFailure } from "@/lib/sme/supervisors";
const failure = (cause: unknown) => { const error = supervisorFailure(cause); return NextResponse.json({ message: error.message }, { status: error.status }); };
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, context: Context) {
  try { return NextResponse.json({ supervisor: await getSupervisor((await context.params).id) }); } catch (cause) { return failure(cause); }
}
export async function PUT(request: Request, context: Context) {
  if (!process.env.DEMO_APP_ORIGIN || request.headers.get("origin") !== process.env.DEMO_APP_ORIGIN) return NextResponse.json({ message: "Open the configured site to continue." }, { status: 403 });
  try { return NextResponse.json({ supervisor: await updateSupervisor((await context.params).id, await request.json()) }); } catch (cause) { return failure(cause); }
}
export async function DELETE(request: Request, context: Context) {
  if (!process.env.DEMO_APP_ORIGIN || request.headers.get("origin") !== process.env.DEMO_APP_ORIGIN) return NextResponse.json({ message: "Open the configured site to continue." }, { status: 403 });
  try { await removeSupervisor((await context.params).id); return new Response(null, { status: 204 }); } catch (cause) { return failure(cause); }
}
