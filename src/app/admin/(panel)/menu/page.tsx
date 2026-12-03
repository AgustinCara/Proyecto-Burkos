"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getApi } from "@/lib/api";
import type { Category, Product } from "@/lib/types";
import { money } from "@/lib/format";
import ProductEditor from "@/components/admin/ProductEditor";
import { draftFromProduct, newDraft, type Draft } from "@/lib/draft";

export default function MenuPage() {
  const api = useMemo(() => getApi(), []);
  const [cats, setCats] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Draft | null>(null);
  const [newCat, setNewCat] = useState("");
  const [confirmCat, setConfirmCat] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setCats(await api.getMenu());
    } catch (e) {
      setError((e as Error).message);
    }
    setLoading(false);
  }, [api]);

  useEffect(() => { load(); }, [load]);

  async function run(p: Promise<void>) {
    try {
      await p;
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    const name = newCat.trim();
    if (!name) return;
    setNewCat("");
    const position = Math.max(0, ...cats.map((c) => c.position)) + 1;
    await run(api.addCategory(name, position));
  }

  /** Reordena una lista y guarda las posiciones nuevas */
  async function move<T extends { id: string; position: number }>(kind: "categories" | "products", list: T[], index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[index], next[j]] = [next[j], next[index]];
    const updates = next
      .map((item, i) => ({ id: item.id, position: i + 1, changed: item.position !== i + 1 }))
      .filter((u) => u.changed);
    await run(api.reorder(kind, updates.map(({ id, position }) => ({ id, position }))));
  }

  async function toggleProduct(p: Product, field: "active" | "available") {
    setCats((prev) => prev.map((c) => ({ ...c, products: c.products.map((x) => (x.id === p.id ? { ...x, [field]: !p[field] } : x)) })));
    await run(api.updateProduct(p.id, { [field]: !p[field] }));
  }

  if (loading) return <p className="text-muted">Cargando carta…</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Carta</h1>
          <p className="text-sm text-muted">Los cambios se ven en la tienda apenas los guardás.</p>
        </div>
        <form onSubmit={addCategory} className="flex gap-2">
          <input className="field w-56" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Nueva categoría" aria-label="Nombre de la nueva categoría" />
          <button className="btn btn-dark" disabled={!newCat.trim()}>Agregar</button>
        </form>
      </div>

      {error && <p className="rounded-lg border border-danger px-3 py-2 text-sm font-semibold text-danger" role="alert">{error}</p>}

      {cats.length === 0 && (
        <p className="rounded-xl border-[1.5px] border-dashed border-line p-8 text-center text-muted">
          Todavía no hay categorías. Creá la primera (por ejemplo &quot;Burgers&quot;) y después agregale productos.
        </p>
      )}

      {cats.map((c, ci) => (
        <section key={c.id} className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-bg px-4 py-3">
            <input
              className="min-w-0 flex-1 bg-transparent font-display text-xl outline-none focus:underline"
              defaultValue={c.name}
              aria-label="Nombre de la categoría"
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== c.name) run(api.updateCategory(c.id, { name: v }));
                else e.target.value = c.name;
              }}
            />
            <label className="flex items-center gap-1.5 text-sm font-semibold">
              <input type="checkbox" checked={c.active} className="accent-[var(--brand)]"
                onChange={() => run(api.updateCategory(c.id, { active: !c.active }))} />
              Visible
            </label>
            <div className="flex">
              <button type="button" className="px-2 text-lg disabled:opacity-30" disabled={ci === 0}
                onClick={() => move("categories", cats, ci, -1)} aria-label="Subir categoría">↑</button>
              <button type="button" className="px-2 text-lg disabled:opacity-30" disabled={ci === cats.length - 1}
                onClick={() => move("categories", cats, ci, 1)} aria-label="Bajar categoría">↓</button>
            </div>
            {confirmCat === c.id ? (
              <span className="flex items-center gap-2 text-sm">
                <span className="font-semibold">¿Borrar con sus {c.products.length} productos?</span>
                <button type="button" className="btn btn-danger px-3 py-1 text-sm"
                  onClick={() => { setConfirmCat(null); run(api.deleteCategory(c.id)); }}>Borrar</button>
                <button type="button" className="btn btn-outline px-3 py-1 text-sm" onClick={() => setConfirmCat(null)}>No</button>
              </span>
            ) : (
              <button type="button" className="text-sm font-semibold text-muted hover:text-danger" onClick={() => setConfirmCat(c.id)}>Borrar</button>
            )}
          </div>

          <input
            className="w-full border-b border-line bg-transparent px-4 py-2 text-sm text-muted outline-none focus:text-ink"
            defaultValue={c.description}
            placeholder="Descripción de la categoría (opcional)"
            aria-label="Descripción de la categoría"
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v !== c.description) run(api.updateCategory(c.id, { description: v }));
            }}
          />

          <ul className="divide-y divide-line">
            {c.products.map((p, pi) => (
              <li key={p.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${p.active ? "" : "opacity-55"}`}>
                {p.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image_url} alt="" className="size-12 flex-none rounded-lg object-cover" />
                ) : (
                  <div className="size-12 flex-none rounded-lg border border-dashed border-line" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted tabular-nums">
                    {p.product_variants.map((v) => (v.name ? `${v.name} ${money(v.price)}` : money(v.price))).join(" · ")}
                    {p.option_groups.length > 0 && ` · ${p.option_groups.length} grupo${p.option_groups.length > 1 ? "s" : ""} de opciones`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={p.available} onChange={() => toggleProduct(p, "available")} className="accent-[var(--brand)]" />
                    Hay stock
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={p.active} onChange={() => toggleProduct(p, "active")} className="accent-[var(--brand)]" />
                    Visible
                  </label>
                  <div className="flex">
                    <button type="button" className="px-1.5 text-lg disabled:opacity-30" disabled={pi === 0}
                      onClick={() => move("products", c.products, pi, -1)} aria-label="Subir producto">↑</button>
                    <button type="button" className="px-1.5 text-lg disabled:opacity-30" disabled={pi === c.products.length - 1}
                      onClick={() => move("products", c.products, pi, 1)} aria-label="Bajar producto">↓</button>
                  </div>
                  <button type="button" className="btn btn-outline px-3 py-1 text-sm" onClick={() => setEditing(draftFromProduct(p))}>Editar</button>
                </div>
              </li>
            ))}
          </ul>
          <div className="px-4 py-3">
            <button type="button" className="btn btn-dark text-sm"
              onClick={() => setEditing(newDraft(c.id, Math.max(0, ...c.products.map((p) => p.position)) + 1))}>
              + Agregar producto
            </button>
          </div>
        </section>
      ))}

      {editing && (
        <ProductEditor api={api} initial={editing} categories={cats} onClose={() => setEditing(null)} onSaved={load} />
      )}
    </div>
  );
}
