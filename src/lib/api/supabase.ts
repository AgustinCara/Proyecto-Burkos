import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "../supabase/client";
import { MENU_SELECT, sortMenu, type Category, type CreatedOrder, type Order, type Settings } from "../types";
import { resizeImage } from "../image";
import type { Api } from "./types";

type Res<T = unknown> = { data: T; error: { message: string } | null };

function must<T>(res: Res<T>): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** Borra los hijos que ya no están en la lista */
async function prune(sb: SupabaseClient, table: string, parentCol: string, parentId: string, keep: string[]) {
  let q = sb.from(table).delete().eq(parentCol, parentId);
  if (keep.length) q = q.not("id", "in", `(${keep.join(",")})`);
  must(await q);
}

export function supabaseApi(): Api {
  const sb = createClient();

  return {
    demo: false,

    async getSettings() {
      return must(await sb.from("settings").select("*").eq("id", 1).single()) as Settings;
    },
    async updateSettings(patch) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id, ...rest } = patch;
      must(await sb.from("settings").update({ ...rest, updated_at: new Date().toISOString() }).eq("id", 1));
    },
    async isOpen() {
      return Boolean(must(await sb.rpc("store_is_open")));
    },

    async getMenu() {
      return sortMenu((must(await sb.from("categories").select(MENU_SELECT)) ?? []) as Category[]);
    },
    async addCategory(name, position) {
      must(await sb.from("categories").insert({ name, position }));
    },
    async updateCategory(id, patch) {
      must(await sb.from("categories").update(patch).eq("id", id));
    },
    async deleteCategory(id) {
      must(await sb.from("categories").delete().eq("id", id));
    },
    async reorder(kind, items) {
      const results = await Promise.all(items.map((i) => sb.from(kind).update({ position: i.position }).eq("id", i.id)));
      results.forEach(must);
    },
    async updateProduct(id, patch) {
      must(await sb.from("products").update(patch).eq("id", id));
    },
    async saveProduct(d) {
      must(await sb.from("products").upsert({
        id: d.id, category_id: d.category_id, name: d.name.trim(), description: d.description.trim(),
        image_url: d.image_url, position: d.position, active: d.active, available: d.available,
      }));

      await prune(sb, "product_variants", "product_id", d.id, d.variants.map((v) => v.id));
      must(await sb.from("product_variants").upsert(
        d.variants.map((v, i) => ({ id: v.id, product_id: d.id, name: v.name.trim(), price: v.price, position: i + 1 })),
      ));

      await prune(sb, "option_groups", "product_id", d.id, d.groups.map((g) => g.id));
      if (d.groups.length) {
        must(await sb.from("option_groups").upsert(
          d.groups.map((g, i) => ({
            id: g.id, product_id: d.id, name: g.name.trim(), min_select: g.min_select, max_select: g.max_select, position: i + 1,
          })),
        ));
      }
      for (const g of d.groups) {
        await prune(sb, "options", "group_id", g.id, g.options.map((o) => o.id));
        if (!g.options.length) continue;
        must(await sb.from("options").upsert(
          g.options.map((o, i) => ({ id: o.id, group_id: g.id, name: o.name.trim(), price: o.price, available: o.available, position: i + 1 })),
        ));
      }
    },
    async deleteProduct(id) {
      must(await sb.from("products").delete().eq("id", id));
    },
    async uploadImage(file, kind) {
      const blob = await resizeImage(file, kind === "logo" ? 400 : 1200, kind === "logo" ? 0.9 : 0.82);
      const path = `${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
      must(await sb.storage.from("menu").upload(path, blob, { contentType: "image/webp", upsert: true }));
      return sb.storage.from("menu").getPublicUrl(path).data.publicUrl;
    },

    async createOrder(p) {
      return must(await sb.rpc("create_order", { p })) as CreatedOrder;
    },
    async listOrders(sinceISO) {
      return must(await sb.from("orders").select("*, order_items(*)").gte("created_at", sinceISO)
        .order("created_at", { ascending: false }).limit(500)) as Order[];
    },
    async setOrderStatus(id, status) {
      must(await sb.from("orders").update({ status }).eq("id", id));
    },
    onOrdersChange(cb) {
      const channel = sb
        .channel(`orders-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, (payload) => cb(payload.eventType === "INSERT"))
        .subscribe();
      return () => {
        sb.removeChannel(channel);
      };
    },
  };
}
