"use client";

import { useEffect, useState } from "react";
import type { Api } from "@/lib/api";
import type { Category } from "@/lib/types";
import type { Draft, DraftGroup, DraftOption, DraftVariant } from "@/lib/draft";
import { uid } from "@/lib/uid";

function validateDraft(d: Draft): string {
  if (!d.name.trim()) return "Escribí el nombre del producto.";
  if (!d.variants.length) return "El producto necesita al menos un precio.";
  if (d.variants.length > 1 && d.variants.some((v) => !v.name.trim())) return "Poné nombre a cada tamaño (ej: Simple, Doble).";
  if (d.variants.some((v) => !Number.isFinite(v.price) || v.price < 0)) return "Revisá los precios.";
  for (const g of d.groups) {
    if (!g.name.trim()) return "Poné nombre a cada grupo de opciones.";
    if (!g.options.length) return `Agregá opciones al grupo "${g.name}".`;
    if (g.options.some((o) => !o.name.trim())) return `Hay una opción sin nombre en "${g.name}".`;
    if (g.max_select < 1 || g.min_select < 0 || g.min_select > g.max_select) return `Revisá el mínimo y máximo de "${g.name}".`;
    if (g.min_select > g.options.length) return `"${g.name}" pide elegir más opciones de las que hay.`;
  }
  return "";
}

const toInt = (s: string) => {
  const n = parseInt(s.replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
};

type Props = {
  api: Api;
  initial: Draft;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
};

export default function ProductEditor({ api, initial, categories, onClose, onSaved }: Props) {
  const [d, setD] = useState<Draft>(initial);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const setVariant = (i: number, patch: Partial<DraftVariant>) =>
    setD((x) => ({ ...x, variants: x.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)) }));
  const setGroup = (i: number, patch: Partial<DraftGroup>) =>
    setD((x) => ({ ...x, groups: x.groups.map((g, j) => (j === i ? { ...g, ...patch } : g)) }));
  const setOption = (gi: number, oi: number, patch: Partial<DraftOption>) =>
    setD((x) => ({
      ...x,
      groups: x.groups.map((g, j) => (j !== gi ? g : { ...g, options: g.options.map((o, k) => (k === oi ? { ...o, ...patch } : o)) })),
    }));

  const otherProducts = categories.flatMap((c) => c.products).filter((p) => p.id !== d.id && p.option_groups.length > 0);

  function copyGroupsFrom(productId: string) {
    const src = otherProducts.find((p) => p.id === productId);
    if (!src) return;
    setD((x) => ({
      ...x,
      groups: [
        ...x.groups,
        ...src.option_groups.map((g) => ({
          id: uid(), name: g.name, min_select: g.min_select, max_select: g.max_select,
          options: g.options.map((o) => ({ id: uid(), name: o.name, price: o.price, available: o.available })),
        })),
      ],
    }));
  }

  async function upload(file: File) {
    setUploading(true);
    setError("");
    try {
      set({ image_url: await api.uploadImage(file, "producto") });
    } catch (e) {
      setError(`No se pudo subir la foto: ${(e as Error).message}`);
    }
    setUploading(false);
  }

  async function save() {
    const problem = validateDraft(d);
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError("");
    try {
      await api.saveProduct(d);
      onSaved();
      onClose();
    } catch (e) {
      setError(`No se pudo guardar: ${(e as Error).message}`);
    }
    setSaving(false);
  }

  async function remove() {
    setSaving(true);
    try {
      await api.deleteProduct(d.id);
    } catch (e) {
      setSaving(false);
      setError(`No se pudo eliminar: ${(e as Error).message}`);
      return;
    }
    setSaving(false);
    onSaved();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Editar producto">
      <button className="absolute inset-0 bg-black/45" aria-label="Cerrar" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-xl flex-col bg-surface shadow-2xl"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-lg font-bold">{d.isNew ? "Nuevo producto" : "Editar producto"}</h2>
          <button className="text-sm font-semibold text-muted" onClick={onClose}>Cerrar</button>
        </div>

        <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
          {/* Datos */}
          <section className="flex flex-col gap-3">
            <div>
              <label className="label" htmlFor="p-name">Nombre</label>
              <input id="p-name" className="field" value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ej: Cheese bacon" />
            </div>
            <div>
              <label className="label" htmlFor="p-desc">Descripción</label>
              <textarea id="p-desc" className="field min-h-[64px]" value={d.description}
                onChange={(e) => set({ description: e.target.value })} placeholder="Ingredientes o detalle" />
            </div>
            <div>
              <label className="label" htmlFor="p-cat">Categoría</label>
              <select id="p-cat" className="field" value={d.category_id} onChange={(e) => set({ category_id: e.target.value })}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={d.active} onChange={(e) => set({ active: e.target.checked })} className="size-4 accent-[var(--brand)]" />
                Visible en el menú
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={d.available} onChange={(e) => set({ available: e.target.checked })} className="size-4 accent-[var(--brand)]" />
                Hay stock
              </label>
            </div>
          </section>

          {/* Foto */}
          <section>
            <span className="label">Foto</span>
            <div className="flex items-center gap-4">
              {d.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={d.image_url} alt="" className="size-24 rounded-lg object-cover" />
              ) : (
                <div className="grid size-24 place-items-center rounded-lg border-[1.5px] border-dashed border-line text-xs text-muted">Sin foto</div>
              )}
              <div className="flex flex-col items-start gap-2">
                <label className="btn btn-outline cursor-pointer text-sm">
                  {uploading ? "Subiendo…" : d.image_url ? "Cambiar foto" : "Subir foto"}
                  <input type="file" accept="image/*" className="sr-only" disabled={uploading}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
                </label>
                {d.image_url && (
                  <button type="button" className="text-sm font-semibold text-muted underline" onClick={() => set({ image_url: null })}>
                    Quitar foto
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Precios */}
          <section className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <span className="label !mb-0">{d.variants.length > 1 ? "Tamaños y precios" : "Precio"}</span>
              <button type="button" className="text-sm font-semibold underline"
                onClick={() => setD((x) => ({ ...x, variants: [...x.variants, { id: uid(), name: "", price: 0 }] }))}>
                + Agregar tamaño
              </button>
            </div>
            {d.variants.map((v, i) => (
              <div key={v.id} className="flex items-center gap-2">
                {d.variants.length > 1 && (
                  <input className="field flex-1" value={v.name} placeholder="Ej: Simple" aria-label="Nombre del tamaño"
                    onChange={(e) => setVariant(i, { name: e.target.value })} />
                )}
                <div className="relative w-36 flex-none">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
                  <input className="field pl-6 tabular-nums" inputMode="numeric" value={v.price ? String(v.price) : ""} placeholder="0"
                    aria-label="Precio" onChange={(e) => setVariant(i, { price: toInt(e.target.value) })} />
                </div>
                {d.variants.length > 1 && (
                  <button type="button" className="px-2 text-lg text-muted hover:text-danger" aria-label="Quitar tamaño"
                    onClick={() => setD((x) => ({
                      ...x,
                      variants: x.variants.filter((_, j) => j !== i).map((vv, _j, arr) => (arr.length === 1 ? { ...vv, name: "" } : vv)),
                    }))}>
                    ×
                  </button>
                )}
              </div>
            ))}
          </section>

          {/* Opciones y agregados */}
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="label !mb-0">Opciones y agregados</span>
              <div className="flex flex-wrap items-center gap-3">
                {otherProducts.length > 0 && (
                  <select className="field !w-auto py-1 text-sm" value="" aria-label="Copiar opciones de otro producto"
                    onChange={(e) => { copyGroupsFrom(e.target.value); e.target.value = ""; }}>
                    <option value="">Copiar de…</option>
                    {otherProducts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                )}
                <button type="button" className="text-sm font-semibold underline"
                  onClick={() => setD((x) => ({
                    ...x,
                    groups: [...x.groups, { id: uid(), name: "", min_select: 0, max_select: 3, options: [{ id: uid(), name: "", price: 0, available: true }] }],
                  }))}>
                  + Agregar grupo
                </button>
              </div>
            </div>
            {d.groups.length === 0 && (
              <p className="text-sm text-muted">
                Usalo para extras (medallón extra, hasta 4) o para elegir algo obligatorio (gusto de la gaseosa, elegir 1).
              </p>
            )}
            {d.groups.map((g, gi) => (
              <div key={g.id} className="flex flex-col gap-2 rounded-xl border border-line p-3">
                <div className="flex items-center gap-2">
                  <input className="field flex-1 font-semibold" value={g.name} placeholder="Ej: Extras" aria-label="Nombre del grupo"
                    onChange={(e) => setGroup(gi, { name: e.target.value })} />
                  <button type="button" className="px-2 text-sm font-semibold text-muted hover:text-danger"
                    onClick={() => setD((x) => ({ ...x, groups: x.groups.filter((_, j) => j !== gi) }))}>
                    Quitar
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted">El cliente elige</span>
                  <select className="field !w-auto py-1" value={g.min_select === 0 ? "opt" : "req"} aria-label="Obligatorio u opcional"
                    onChange={(e) => setGroup(gi, { min_select: e.target.value === "opt" ? 0 : Math.max(1, Math.min(g.max_select, 1)) })}>
                    <option value="opt">opcional</option>
                    <option value="req">obligatorio</option>
                  </select>
                  {g.min_select > 0 && (
                    <>
                      <span className="text-muted">mínimo</span>
                      <input className="field !w-14 py-1 text-center" inputMode="numeric" value={g.min_select} aria-label="Mínimo"
                        onChange={(e) => setGroup(gi, { min_select: Math.max(1, toInt(e.target.value)) })} />
                    </>
                  )}
                  <span className="text-muted">hasta</span>
                  <input className="field !w-14 py-1 text-center" inputMode="numeric" value={g.max_select} aria-label="Máximo"
                    onChange={(e) => setGroup(gi, { max_select: Math.max(1, toInt(e.target.value)) })} />
                </div>
                {g.options.map((o, oi) => (
                  <div key={o.id} className="flex items-center gap-2">
                    <input className="field flex-1" value={o.name} placeholder="Ej: Medallón extra" aria-label="Nombre de la opción"
                      onChange={(e) => setOption(gi, oi, { name: e.target.value })} />
                    <div className="relative w-28 flex-none">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">+$</span>
                      <input className="field pl-8 tabular-nums" inputMode="numeric" value={o.price ? String(o.price) : ""} placeholder="0"
                        aria-label="Precio extra" onChange={(e) => setOption(gi, oi, { price: toInt(e.target.value) })} />
                    </div>
                    <label className="flex items-center gap-1 text-xs text-muted" title="Hay stock">
                      <input type="checkbox" checked={o.available} onChange={(e) => setOption(gi, oi, { available: e.target.checked })}
                        className="accent-[var(--brand)]" />
                      Stock
                    </label>
                    <button type="button" className="px-1 text-lg text-muted hover:text-danger" aria-label="Quitar opción"
                      onClick={() => setGroup(gi, { options: g.options.filter((_, k) => k !== oi) })}>×</button>
                  </div>
                ))}
                <button type="button" className="self-start text-sm font-semibold underline"
                  onClick={() => setGroup(gi, { options: [...g.options, { id: uid(), name: "", price: 0, available: true }] })}>
                  + Agregar opción
                </button>
              </div>
            ))}
          </section>

          {!d.isNew && (
            <section className="border-t border-line pt-4">
              {confirmDelete ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">¿Eliminar &quot;{d.name}&quot;? No se puede deshacer.</span>
                  <button type="button" className="btn btn-danger text-sm" onClick={remove} disabled={saving}>Eliminar</button>
                  <button type="button" className="btn btn-outline text-sm" onClick={() => setConfirmDelete(false)}>No</button>
                </div>
              ) : (
                <button type="button" className="text-sm font-semibold text-danger underline" onClick={() => setConfirmDelete(true)}>
                  Eliminar producto
                </button>
              )}
              <p className="mt-1 text-xs text-muted">Si solo no lo tenés hoy, mejor destildá &quot;Hay stock&quot;.</p>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-line px-5 py-3.5">
          {error && <p className="text-sm font-semibold text-danger" role="alert">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
            <button type="button" className="btn btn-brand flex-1" onClick={save} disabled={saving || uploading}>
              {saving ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
