import type { Category, Product } from "@/lib/types";

export type CartLine = {
  key: string;
  productId: string;
  variantId: string;
  optionIds: string[];
  title: string;      // "Clásica (Doble)"
  detail: string;     // "+ Extra fior di latte, + Aceitunas"
  unitPrice: number;
  qty: number;
};

export function lineKey(variantId: string, optionIds: string[]): string {
  return [variantId, ...[...optionIds].sort()].join("|");
}

export function isSimple(p: Product): boolean {
  return p.product_variants.length === 1 && p.option_groups.length === 0;
}

export function priceFrom(p: Product): number {
  return Math.min(...p.product_variants.map((v) => v.price));
}

export function makeLine(p: Product, variantId: string, optionIds: string[], qty: number): CartLine | null {
  const v = p.product_variants.find((x) => x.id === variantId);
  if (!v) return null;
  const opts = p.option_groups.flatMap((g) => g.options).filter((o) => optionIds.includes(o.id));
  if (opts.length !== optionIds.length) return null;
  return {
    key: lineKey(variantId, optionIds),
    productId: p.id,
    variantId,
    optionIds: [...optionIds].sort(),
    title: v.name ? `${p.name} (${v.name})` : p.name,
    detail: opts.map((o) => o.name).join(", "),
    unitPrice: v.price + opts.reduce((a, o) => a + o.price, 0),
    qty,
  };
}

/** Recalcula el carrito guardado contra el menú actual (precios nuevos, productos que ya no están) */
export function reconcile(saved: CartLine[], categories: Category[]): CartLine[] {
  const products = new Map(categories.flatMap((c) => c.products).map((p) => [p.id, p]));
  const out: CartLine[] = [];
  for (const l of saved) {
    const p = products.get(l.productId);
    if (!p || !p.available) continue;
    const fresh = makeLine(p, l.variantId, l.optionIds ?? [], l.qty);
    if (fresh && fresh.qty > 0) out.push(fresh);
  }
  return out;
}
