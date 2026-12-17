import "server-only";
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { database } from "@/lib/packages/store";

const deriveKey = promisify(scrypt);
export class SMEAccountInputError extends Error {}
const invalid = "Check the registration details and try again.";
const credentials = "The email address or password is incorrect.";

export async function smeAccount(form: FormData, register: boolean) {
  const field = (key: string) => String(form.get(key) ?? "");
  const email = field("email").trim().toLowerCase();
  const password = field("password");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length > 256)
    throw new SMEAccountInputError(register ? invalid : credentials);
  const sql = database();
  if (!register) {
    const [account] = await sql`select id, salt, password_hash from ezra_profiles.sme_accounts where email=${email}`;
    const key = await deriveKey(password, account?.salt ?? "unknown-sme-identity", 64) as Buffer;
    if (!account || !timingSafeEqual(key, Buffer.from(account.password_hash, "hex")))
      throw new SMEAccountInputError(credentials);
    return String(account.id);
  }
  const fullName = field("fullName").trim().replace(/\s+/g, " ");
  const companyName = field("companyName").trim().replace(/\s+/g, " ");
  if (!fullName || fullName.length > 200 || !companyName || companyName.length > 200 ||
      password.length < 8 || password !== field("confirmPassword") || field("terms") !== "on")
    throw new SMEAccountInputError(invalid);
  const id = randomUUID(), companyId = randomUUID();
  const salt = randomBytes(16).toString("hex");
  const hash = (await deriveKey(password, salt, 64) as Buffer).toString("hex");
  try {
    await sql.begin(async tx => {
      const [student] = await tx`select 1 from ezra_profiles.student_accounts where email=${email}`;
      if (student) throw new SMEAccountInputError("Unable to create this account. If you already registered, sign in.");
      const rows = await tx`insert into ezra_profiles.sme_accounts(id,email,full_name,salt,password_hash)
        values(${id},${email},${fullName},${salt},${hash}) on conflict(email) do nothing returning id`;
      if (!rows.length) throw new SMEAccountInputError("Unable to create this account. If you already registered, sign in.");
      await tx`insert into ezra_profiles.companies(id,owner_account_id,name) values(${companyId},${id},${companyName})`;
    });
  } catch (cause) {
    if (cause instanceof SMEAccountInputError) throw cause;
    throw new Error("SME registration failed.");
  }
  return id;
}

export async function smeIdentity(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [account] = await database()`select id, full_name from ezra_profiles.sme_accounts where id=${id}`;
  return account ? { id: String(account.id), name: String(account.full_name) } : null;
}
