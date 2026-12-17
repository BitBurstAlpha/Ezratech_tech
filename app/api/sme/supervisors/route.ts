import { NextResponse } from "next/server";
import { createSupervisor, listSupervisors, supervisorFailure } from "@/lib/sme/supervisors";
const failure = (cause: unknown) => { const error = supervisorFailure(cause); return NextResponse.json({ message: error.message }, { status: error.status }); };
export async function GET() {
  try { return NextResponse.json({ supervisors: await listSupervisors() }); } catch (cause) { return failure(cause); }
}
export async function POST(request: Request) {
  if (!process.env.DEMO_APP_ORIGIN || request.headers.get("origin") !== process.env.DEMO_APP_ORIGIN) return NextResponse.json({ message: "Open the configured site to continue." }, { status: 403 });
  try { return NextResponse.json({ supervisor: await createSupervisor(await request.json()) }, { status: 201 }); } catch (cause) { return failure(cause); }
}
