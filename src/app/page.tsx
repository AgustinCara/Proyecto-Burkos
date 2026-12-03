import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { MENU_SELECT, sortMenu, type Category, type Settings } from "@/lib/types";
import Storefront from "@/components/store/Storefront";
import DemoHome from "@/components/store/DemoHome";
import { DEMO } from "@/lib/env";
import carta from "@/data/carta.json";

// El menú se lee en cada visita: los cambios del panel se ven al instante.
export const dynamic = "force-dynamic";

async function load() {
  const supabase = await createClient();
  const [settingsRes, menuRes, openRes] = await Promise.all([
    supabase.from("settings").select("*").eq("id", 1).single(),
    supabase.from("categories").select(MENU_SELECT).eq("active", true),
    supabase.rpc("store_is_open"),
  ]);
  return {
    settings: settingsRes.data as Settings | null,
    categories: sortMenu((menuRes.data ?? []) as Category[])
      .map((c) => ({ ...c, products: c.products.filter((p) => p.active && p.product_variants.length > 0) }))
      .filter((c) => c.products.length > 0),
    isOpen: Boolean(openRes.data),
    error: settingsRes.error ?? menuRes.error,
  };
}

export async function generateMetadata(): Promise<Metadata> {
  if (DEMO) return { title: `${carta.settings.name} · Pedidos`, description: carta.settings.tagline };
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("name, tagline").eq("id", 1).single();
  if (!data) return {};
  return { title: `${data.name} · Pedidos`, description: data.tagline || "Hacé tu pedido online." };
}

export default async function Home() {
  if (DEMO) return <DemoHome />;
  const { settings, categories, isOpen, error } = await load();

  if (!settings) {
    return (
      <main className="wrap py-16">
        <h1 className="font-display text-3xl">Falta configurar la base de datos</h1>
        <p className="mt-3 max-w-prose text-muted">
          No se pudieron leer los ajustes del local. Revisá que hayas corrido <code>supabase/schema.sql</code> y que las
          variables de entorno estén cargadas.
          {error ? ` Detalle: ${error.message}` : ""}
        </p>
      </main>
    );
  }

  return <Storefront settings={settings} categories={categories} isOpen={isOpen} />;
}
