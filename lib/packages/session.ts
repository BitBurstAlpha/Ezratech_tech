import "server-only";
import { database } from "./store";
import { smeIdentity } from "@/lib/sme-account";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";

export const actors = {
  alex: { name: "Alex Morgan", role: "student" },
  emma: { name: "Emma Clarke", role: "student" },
  northstar: { name: "Northstar Retail", role: "sme" },
  willow: { name: "Willow Studio", role: "sme" },
  admin: { name: "Demo presenter", role: "admin" },
} as const;
export type Actor = keyof typeof actors;
const cookieName = "ezra_package_session";
export function unverifiedSMEAllowed() {
  return process.env.NODE_ENV !== "production" || process.env.DEMO_ALLOW_UNVERIFIED_SME !== "false";
}
function sign(value: string) {
  const secret = process.env.DEMO_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Configure the demo session secret.");
  return createHmac("sha256", secret).update(value).digest("hex");
}
export function localStudentAvailable(host: string | null) {
  const origin = process.env.DEMO_APP_ORIGIN;
  return process.env.NODE_ENV === "development" && !process.env.NETLIFY &&
    process.env.DEMO_LOCAL_STUDENT === "true" && process.env.PAYPAL_ENV === "sandbox" &&
    (process.env.DEMO_SESSION_SECRET?.length ?? 0) >= 32 &&
    !!origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) &&
    host === new URL(origin).host;
}
export function presenterAllowed(value: string) {
  const expected = process.env.DEMO_PRESENTER_KEY;
  return !!expected && expected.length >= 32 && timingSafeEqual(Buffer.from(sign(value)), Buffer.from(sign(expected)));
}
export async function session() {
  const raw = (await cookies()).get(cookieName)?.value;
  if (!raw) return null;
  const [space, actor, expiry, mac, extra] = raw.split(".");
  if (extra !== undefined || !/^\d+$/.test(expiry) || !space || !process.env.DEMO_SESSION_SECRET || process.env.DEMO_SESSION_SECRET.length < 32) return null;
  const signed = sign([space, actor, expiry].join("."));
  if ((actor !== "student" && actor !== "sme" && !Object.hasOwn(actors, actor)) || Number(expiry) <= Date.now() || mac?.length !== 64 || !/^[a-f0-9]{64}$/.test(mac) || !timingSafeEqual(Buffer.from(mac), Buffer.from(signed))) return null;
  if (actor === "student") {
    const user = space + "/student";
    const [account] = await database()`select a.onboarded, p.profile->'sections'->'Overview'->0->>'Full name' as name
      from ezra_profiles.student_accounts a join ezra_profiles.student_profiles p on p.user_id=${user} where a.id=${space} and (to_jsonb(a)->>'deactivated_at') is null`;
    if (!account) return null;
    return { name: String(account.name), onboarded: Boolean(account.onboarded), role: "student" as const, user, space, actor: "student" as const };
  }
  if (actor === "sme") {
    if (!unverifiedSMEAllowed()) return null;
    const account = await smeIdentity(space);
    return account ? { name: account.name, role: "sme" as const, user: space + "/sme", space, actor: "sme" as const } : null;
  }
  return { ...actors[actor as Actor], user: space + "/" + actor, space, actor: actor as Actor };
}
export async function scenarioSpace(fresh: boolean) {
  const current = !fresh && (await session())?.space;
  return current && !current.startsWith("staff-") ? current : randomUUID();
}
export async function issue(actor: Actor | "student" | "sme", space: string) {
  const value = [space, actor, Date.now() + 8 * 3600000].join(".");
  (await cookies()).set(cookieName, value + "." + sign(value), { httpOnly: true, sameSite: "lax", secure: process.env.DEMO_APP_ORIGIN?.startsWith("https://") ?? true, path: "/", maxAge: 28800 });
}

export async function endSession() {
  (await cookies()).delete(cookieName);
}

// The private staff namespace is issued only after verifying a named administrator.
const staffSpace = /^staff-([a-z0-9_]{1,64})$/;
export function managementAdministrator(actor: Awaited<ReturnType<typeof session>>) {
  if (actor?.role !== "admin") return null;
  const id = staffSpace.exec(actor.space)?.[1];
  return id && staffCredentials().has(id) ? id : null;
}
function staffCredentials() {
  const configured: unknown = JSON.parse(process.env.EZRA_STUDENT_ADMINS ?? "{}");
  if (!configured || typeof configured !== "object" || Array.isArray(configured)) return new Map<string,string>();
  return new Map(Object.entries(configured).filter((entry): entry is [string,string] =>
    /^[a-z0-9_]{1,64}$/.test(entry[0]) && typeof entry[1] === "string" && entry[1].length >= 32));
}
export function verifyStaff(id: string, key: string) {
  const expected = staffCredentials().get(id);
  return !!expected && timingSafeEqual(Buffer.from(sign(key)), Buffer.from(sign(expected)));
}
