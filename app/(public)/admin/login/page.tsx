import { Brand } from "@/components/landing/brand";
import { AdminDemoLogin } from "@/components/demo/admin-demo-login";

export default function AdminLoginPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-section p-5">
      <section className="w-full max-w-md space-y-6 rounded-xl border border-border bg-white p-8">
        <Brand />
        <h1 className="text-2xl font-semibold">Administrator sign in</h1>
        <AdminDemoLogin />
      </section>
    </main>
  );
}
