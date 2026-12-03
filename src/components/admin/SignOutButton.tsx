"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SignOutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  async function out() {
    await createClient().auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  }
  return (
    <button type="button" onClick={out}
      className={compact ? "rounded-full px-3 py-1.5 text-muted hover:bg-line" : "btn btn-outline"}>
      Salir
    </button>
  );
}
