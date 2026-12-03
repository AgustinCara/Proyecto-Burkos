"use client";

import { useEffect, useMemo, useState } from "react";
import { getApi } from "@/lib/api";
import type { Settings } from "@/lib/types";
import { hoursText } from "@/lib/format";

const WEEK = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAME = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export default function AjustesPage() {
  const api = useMemo(() => getApi(), []);
  const [s, setS] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    api.getSettings().then(setS, (e: Error) => setMsg({ ok: false, text: e.message }));
  }, [api]);

  if (!s) return <p className="text-muted">{msg?.text ?? "Cargando ajustes…"}</p>;

  const set = (patch: Partial<Settings>) => { setS({ ...s, ...patch }); setMsg(null); };

  async function uploadLogo(file: File) {
    setUploading(true);
    try {
      set({ logo_url: await api.uploadImage(file, "logo") });
    } catch (e) {
      setMsg({ ok: false, text: `No se pudo subir el logo: ${(e as Error).message}` });
    }
    setUploading(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!s) return;
    const phone = s.whatsapp.replace(/\D/g, "");
    if (phone.length < 10) { setMsg({ ok: false, text: "Revisá el número de WhatsApp: tiene que incluir código de país y área." }); return; }
    if (!s.delivery_enabled && !s.pickup_enabled) { setMsg({ ok: false, text: "Activá al menos delivery o retiro en el local." }); return; }
    if (!s.pay_cash && !s.pay_transfer && !s.pay_mercadopago) { setMsg({ ok: false, text: "Activá al menos una forma de pago." }); return; }
    setSaving(true);
    const next = { ...s, whatsapp: phone, instagram: s.instagram.replace(/^@/, "").trim() };
    try {
      await api.updateSettings(next);
      setS(next);
      setMsg({ ok: true, text: "Cambios guardados." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setSaving(false);
  }

  const check = (key: keyof Settings, label: string) => (
    <label className="flex items-center gap-2 font-semibold">
      <input type="checkbox" checked={Boolean(s[key])} onChange={(e) => set({ [key]: e.target.checked } as Partial<Settings>)}
        className="size-4 accent-[var(--brand)]" />
      {label}
    </label>
  );

  return (
    <form onSubmit={save} className="mx-auto flex max-w-2xl flex-col gap-6 pb-24">
      <h1 className="font-display text-2xl">Ajustes del local</h1>

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="text-lg font-bold">Datos</h2>
        <div className="flex items-center gap-4">
          {s.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.logo_url} alt="" className="size-20 rounded-full object-cover" />
          ) : (
            <div className="grid size-20 place-items-center rounded-full border-[1.5px] border-dashed border-line text-xs text-muted">Logo</div>
          )}
          <div className="flex flex-col items-start gap-1.5">
            <label className="btn btn-outline cursor-pointer text-sm">
              {uploading ? "Subiendo…" : s.logo_url ? "Cambiar logo" : "Subir logo"}
              <input type="file" accept="image/*" className="sr-only" disabled={uploading}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); e.target.value = ""; }} />
            </label>
            {s.logo_url && <button type="button" className="text-sm text-muted underline" onClick={() => set({ logo_url: null })}>Quitar logo</button>}
          </div>
        </div>
        <Field label="Nombre del local" id="name" value={s.name} onChange={(v) => set({ name: v })} />
        <Field label="Frase de presentación" id="tagline" value={s.tagline} onChange={(v) => set({ tagline: v })} placeholder="Ej: Smash burgers de primera" />
        <Field label="WhatsApp que recibe los pedidos" id="wa" value={s.whatsapp} onChange={(v) => set({ whatsapp: v })}
          hint="Con código de país, sin el 15. Ej: 5491173647800 para 11-7364-7800." inputMode="tel" />
        <Field label="Dirección" id="addr" value={s.address} onChange={(v) => set({ address: v })} />
        <Field label="Instagram" id="ig" value={s.instagram} onChange={(v) => set({ instagram: v })} placeholder="usuario, sin @" />
      </section>

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="text-lg font-bold">Horario de pedidos</h2>
        <div className="flex flex-col divide-y divide-line">
          {WEEK.map((d) => {
            const h = s.schedule[d];
            const setDay = (patch: Partial<typeof h>) =>
              set({ schedule: s.schedule.map((x, i) => (i === d ? { ...x, ...patch } : x)) });
            return (
              <div key={d} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
                <label className="flex w-28 items-center gap-2 font-semibold">
                  <input type="checkbox" checked={h.open} onChange={(e) => setDay({ open: e.target.checked })}
                    className="size-4 accent-[var(--brand)]" />
                  {DAY_NAME[d]}
                </label>
                {h.open ? (
                  <div className="flex items-center gap-2 text-sm">
                    <input type="time" className="field w-32" aria-label={`${DAY_NAME[d]}: abre`} value={h.from}
                      onChange={(e) => setDay({ from: e.target.value })} />
                    <span className="text-muted">a</span>
                    <input type="time" className="field w-32" aria-label={`${DAY_NAME[d]}: cierra`} value={h.to}
                      onChange={(e) => setDay({ to: e.target.value })} />
                  </div>
                ) : (
                  <span className="text-sm text-muted">Cerrado</span>
                )}
                {h.open && (
                  <button type="button" className="ml-auto text-xs font-semibold text-muted underline"
                    onClick={() => set({ schedule: s.schedule.map((x) => (x.open ? { ...x, from: h.from, to: h.to } : x)) })}>
                    Copiar a los días abiertos
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-sm text-muted">
          En la tienda se ve: <b className="text-ink">{hoursText(s) || "sin días abiertos"}</b>. Si cierra después de
          medianoche, poné la hora igual (ej: de 20:00 a 01:00). Para abrir o cerrar un día puntual, usá los botones de la
          pantalla de Pedidos.
        </p>
        <div>
          <label className="label" htmlFor="closedmsg">Mensaje cuando está cerrado (opcional)</label>
          <input id="closedmsg" className="field" value={s.closed_message} onChange={(e) => set({ closed_message: e.target.value })}
            placeholder="Ej: Hoy no abrimos por feriado. ¡Te esperamos mañana!" />
        </div>
      </section>

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="text-lg font-bold">Entrega</h2>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {check("delivery_enabled", "Delivery")}
          {check("pickup_enabled", "Retiro en el local")}
        </div>
        {s.delivery_enabled && (
          <div>
            <span className="label">Costo de envío</span>
            <div className="flex flex-wrap items-center gap-3">
              <div className="seg">
                <button type="button" aria-pressed={s.delivery_fee === null} onClick={() => set({ delivery_fee: null })}>A confirmar</button>
                <button type="button" aria-pressed={s.delivery_fee !== null} onClick={() => set({ delivery_fee: s.delivery_fee ?? 0 })}>Precio fijo</button>
              </div>
              {s.delivery_fee !== null && (
                <MoneyInput id="fee" value={s.delivery_fee} onChange={(n) => set({ delivery_fee: n })} label="Costo de envío" />
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted">Con &quot;A confirmar&quot;, el cliente ve el total sin envío y se lo pasás por WhatsApp. Precio fijo en $0 = envío gratis.</p>
          </div>
        )}
        <div>
          <label className="label" htmlFor="min">Pedido mínimo</label>
          <MoneyInput id="min" value={s.min_order} onChange={(n) => set({ min_order: n })} label="Pedido mínimo" />
          <p className="mt-1.5 text-xs text-muted">0 = sin mínimo.</p>
        </div>
      </section>

      <section className="card flex flex-col gap-4 p-5">
        <h2 className="text-lg font-bold">Formas de pago</h2>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {check("pay_cash", "Efectivo")}
          {check("pay_transfer", "Transferencia")}
          {check("pay_mercadopago", "Mercado Pago")}
        </div>
        {s.pay_transfer && (
          <Field label="Alias o CBU para transferencias" id="alias" value={s.transfer_alias} onChange={(v) => set({ transfer_alias: v })}
            hint="Se le muestra al cliente cuando elige transferencia." />
        )}
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div className="wrap flex items-center justify-end gap-3 py-3">
          {msg && <p className={`text-sm font-semibold ${msg.ok ? "text-wa" : "text-danger"}`} role="status">{msg.text}</p>}
          <button className="btn btn-brand px-6 py-2.5" disabled={saving}>{saving ? "Guardando…" : "Guardar cambios"}</button>
        </div>
      </div>
    </form>
  );
}

function Field({ label, id, value, onChange, placeholder, hint, inputMode }: {
  label: string; id: string; value: string; onChange: (v: string) => void;
  placeholder?: string; hint?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="field" value={value} placeholder={placeholder} inputMode={inputMode} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function MoneyInput({ id, value, onChange, label }: { id: string; value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="relative w-40">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
      <input id={id} aria-label={label} className="field pl-6 tabular-nums" inputMode="numeric" value={value ? String(value) : ""} placeholder="0"
        onChange={(e) => onChange(parseInt(e.target.value.replace(/\D/g, ""), 10) || 0)} />
    </div>
  );
}
