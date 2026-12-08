"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FormField } from "@/components/forms/form-field";
import { primaryButton } from "@/components/student/workspace/workspace-ui";

export function AdminDemoLogin() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/packages/admin-login", {
        method: "POST",
        body,
      });
      if (response.ok) router.replace("/admin/students");
      else
        setError("Sign-in failed. Check your administrator ID and access key.");
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <FormField
        id="administrator"
        name="administrator"
        label="Administrator ID"
        required
      />
      <FormField
        id="admin-key"
        name="key"
        label="Administrator access key"
        type="password"
        required
      />
      {error && <p role="alert">{error}</p>}
      <button disabled={pending} className={primaryButton}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
