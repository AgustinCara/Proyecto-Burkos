"use client";

import { useEffect, useMemo, useState } from "react";
import type { OptionGroup, Product } from "@/lib/types";
import { money } from "@/lib/format";

type Props = {
  product: Product;
  onClose: () => void;
  onAdd: (variantId: string, optionIds: string[], qty: number) => void;
};

function groupHint(g: OptionGroup): string {
  if (g.min_select === 1 && g.max_select === 1) return "Elegí 1";
  if (g.min_select === 0) return g.max_select === 1 ? "Opcional" : `Opcional, hasta ${g.max_select}`;
  if (g.min_select === g.max_select) return `Elegí ${g.min_select}`;
  return `Elegí de ${g.min_select} a ${g.max_select}`;
}

export default function ProductSheet({ product, onClose, onAdd }: Props) {
  const [variantId, setVariantId] = useState(product.product_variants[0]?.id ?? "");
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const variant = product.product_variants.find((v) => v.id === variantId);
  const allOptions = useMemo(() => product.option_groups.flatMap((g) => g.options), [product]);
  const optionIds = Object.values(picked).flat();
  const unit = (variant?.price ?? 0) + allOptions.filter((o) => optionIds.includes(o.id)).reduce((a, o) => a + o.price, 0);

  const missing = product.option_groups.filter((g) => (picked[g.id]?.length ?? 0) < g.min_select);

  function toggle(g: OptionGroup, id: string) {
    setPicked((prev) => {
      const cur = prev[g.id] ?? [];
      if (cur.includes(id)) return { ...prev, [g.id]: cur.filter((x) => x !== id) };
      if (g.max_select === 1) return { ...prev, [g.id]: [id] };
      if (cur.length >= g.max_select) return prev;
      return { ...prev, [g.id]: [...cur, id] };
    });
  }

  function submit() {
    setTried(true);
    if (missing.length || !variant) return;
    onAdd(variant.id, optionIds, qty);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={product.name}>
      <button className="absolute inset-0 bg-black/50" aria-label="Cerrar" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div className="overflow-y-auto">
          {product.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.image_url} alt="" className="aspect-[16/10] w-full object-cover" />
          )}
          <div className="flex flex-col gap-5 p-5">
            <div>
              <h2 className="font-display text-[28px] uppercase leading-none tracking-wide">{product.name}</h2>
              {product.description && <p className="mt-1 text-muted">{product.description}</p>}
            </div>

            {product.product_variants.length > 1 && (
              <fieldset className="flex flex-col gap-2">
                <legend className="label">Tamaño</legend>
                {product.product_variants.map((v) => (
                  <label key={v.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border-[1.5px] border-line px-3 py-2.5 has-[:checked]:border-ink">
                    <span className="flex items-center gap-3">
                      <input type="radio" name="variant" checked={variantId === v.id} onChange={() => setVariantId(v.id)} className="accent-[var(--brand)]" />
                      {v.name}
                    </span>
                    <span className="font-semibold tabular-nums">{money(v.price)}</span>
                  </label>
                ))}
              </fieldset>
            )}

            {product.option_groups.map((g) => {
              const cur = picked[g.id] ?? [];
              const bad = tried && cur.length < g.min_select;
              return (
                <fieldset key={g.id} className="flex flex-col gap-2">
                  <legend className="mb-1 flex w-full items-baseline justify-between gap-3">
                    <span className="label !mb-0">{g.name}</span>
                    <span className={`text-xs font-semibold ${bad ? "text-danger" : "text-muted"}`}>{groupHint(g)}</span>
                  </legend>
                  {g.options.map((o) => {
                    const on = cur.includes(o.id);
                    const full = !on && g.max_select > 1 && cur.length >= g.max_select;
                    const disabled = !o.available || full;
                    return (
                      <label key={o.id}
                        className={`flex items-center justify-between gap-3 rounded-lg border-[1.5px] px-3 py-2.5 ${on ? "border-ink" : "border-line"} ${disabled ? "opacity-50" : "cursor-pointer"}`}>
                        <span className="flex items-center gap-3">
                          <input
                            type={g.max_select === 1 ? "radio" : "checkbox"}
                            name={g.id}
                            checked={on}
                            disabled={disabled}
                            onChange={() => toggle(g, o.id)}
                            className="accent-[var(--brand)]"
                          />
                          {o.name}
                          {!o.available && <span className="text-xs text-muted">Sin stock</span>}
                        </span>
                        {o.price > 0 && <span className="text-sm font-semibold tabular-nums">+{money(o.price)}</span>}
                      </label>
                    );
                  })}
                </fieldset>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-line p-4">
          <div className="stepper">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Uno menos">−</button>
            <span>{qty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(50, q + 1))} aria-label="Uno más">+</button>
          </div>
          <button type="button" className="btn btn-brand flex-1 justify-between py-3 text-base" onClick={submit}>
            <span>Agregar</span>
            <span className="tabular-nums">{money(unit * qty)}</span>
          </button>
        </div>
        {tried && missing.length > 0 && (
          <p className="px-4 pb-3 text-sm font-semibold text-danger" role="alert">
            Falta elegir: {missing.map((g) => g.name).join(", ")}.
          </p>
        )}
      </div>
    </div>
  );
}
