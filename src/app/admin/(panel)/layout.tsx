import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DEMO } from "@/lib/env";
import AdminNav from "@/components/admin/AdminNav";
import SignOutButton from "@/components/admin/SignOutButton";
import DemoBanner from "@/components/admin/DemoBanner";

export const dynamic = "force-dynamic";

function Shell({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky z-30 border-b border-line bg-surface" style={{ top: "env(safe-area-inset-top, 0px)" }}>
        <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2.5">
          <p className="font-display text-lg">{name}</p>
          <AdminNav demo={DEMO} />
        </div>
      </header>
      {DEMO && <DemoBanner />}
      <div className="wrap py-6">{children}</div>
    </div>
  );
}

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (DEMO) return <Shell name="Panel (demo)">{children}</Shell>;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data: admin } = await supabase.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  const { data: settings } = await supabase.from("settings").select("name").eq("id", 1).maybeSingle();

  if (!admin) {
    return (
      <main className="wrap flex min-h-dvh items-center justify-center py-10">
        <div className="card flex max-w-md flex-col gap-3 p-6">
          <h1 className="text-xl font-bold">Tu usuario no tiene permiso</h1>
          <p className="text-muted">
            Ingresaste como {user.email}, pero ese usuario no figura como administrador del local. Pedile al
            desarrollador que lo agregue.
          </p>
          <SignOutButton />
        </div>
      </main>
    );
  }

  return <Shell name={settings?.name ?? "Panel"}>{children}</Shell>;
}
