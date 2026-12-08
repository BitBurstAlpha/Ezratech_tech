import "server-only";
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { database } from "@/lib/packages/store";
import { ensurePlan } from "@/lib/learning/store";
import { initial } from "./model";

const deriveKey = promisify(scrypt);
export class AccountInputError extends Error {}

export async function studentAccount(form: FormData, register: boolean) {
  const field = (key: string) => String(form.get(key) ?? "");
  const email = field("email").trim().toLowerCase();
  const password = field("password");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length > 256)
    throw new AccountInputError("Enter a valid email address and password.");
  const sql = database();
  if (!register) {
    const [account] = await sql`select id, salt, password_hash from ezra_profiles.student_accounts a where email=${email} and (to_jsonb(a)->>'deactivated_at') is null`;
    const key = await deriveKey(password, account?.salt ?? "unknown-student-identity", 64) as Buffer;
    if (!account || !timingSafeEqual(key, Buffer.from(account.password_hash, "hex")))
      throw new AccountInputError("The email address or password is incorrect.");
    return String(account.id);
  }
  const first = field("first-name").trim(), last = field("last-name").trim();
  if (!first || !last || first.length > 100 || last.length > 100 ||
      password.length < 8 || password !== field("confirm-password") || field("agreement") !== "on")
    throw new AccountInputError("Check your name, password confirmation and registration agreement.");
  const id = randomUUID();
  const user = id + "/student";
  const salt = randomBytes(16).toString("hex");
  const hash = (await deriveKey(password, salt, 64) as Buffer).toString("hex");
  const profile = initial(first + " " + last);
  profile.sections.Overview[0].Email = email;
  await sql.begin(async tx => {
    const rows = await tx`insert into ezra_profiles.student_accounts(id,email,salt,password_hash)
      values (${id},${email},${salt},${hash}) on conflict(email) do nothing returning id`;
    if (!rows.length) throw new AccountInputError("Unable to create this account. If you already registered, sign in.");
    await tx`insert into ezra_profiles.student_profiles(user_id,profile) values(${user},${tx.json(profile)})`;
    await ensurePlan(tx,user);
  });
  return id;
}
