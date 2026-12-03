"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getApi } from "@/lib/api";
import type { Order, OrderStatus, StatusMode } from "@/lib/types";
import { DELIVERY_LABEL, money, PAYMENT_LABEL, STATUS_LABEL } from "@/lib/format";

type Filter = "activos" | "hoy" | "semana";
const FINAL: OrderStatus[] = ["entregado", "cancelado"];

const STATUS_STYLE: Record<OrderStatus, string> = {
  nuevo: "bg-brand text-brand-ink",
  preparando: "bg-sky-700 text-white",
  listo: "bg-violet-700 text-white",
  en_camino: "bg-violet-700 text-white",
  entregado: "bg-line text-muted",
  cancelado: "border border-danger text-danger",
};

function nextStatus(o: Order): OrderStatus | null {
  switch (o.status) {
    case "nuevo": return "preparando";
    case "preparando": return o.delivery_method === "delivery" ? "en_camino" : "listo";
    case "listo":
    case "en_camino": return "entregado";
    default: return null;
  }
}

const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  preparando: "Empezar a preparar",
  en_camino: "Salió el delivery",
  listo: "Listo para retirar",
  entregado: "Marcar entregado",
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function timeAgo(iso: string, now: number) {
  const min = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `hace ${h} h` : new Date(iso).toLocaleDateString("es-AR");
}

export default function PedidosPage() {
  const api = useMemo(() => getApi(), []);
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<Filter>("activos");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [sound, setSound] = useState(false);
  const [mode, setMode] = useState<StatusMode>("auto");
  const [isOpen, setIsOpen] = useState<boolean | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const soundRef = useRef(false);
  soundRef.current = sound;

  const load = useCallback(async () => {
    const since = new Date(startOfToday().getTime() - 6 * 86400000);
    try {
      setOrders(await api.listOrders(since.toISOString()));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
    setLoading(false);
  }, [api]);

  const loadStatus = useCallback(async () => {
    try {
      const [s, open] = await Promise.all([api.getSettings(), api.isOpen()]);
      setMode(s.status_mode);
      setIsOpen(open);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [api]);

  const beep = useCallback(() => {
    const ctx = audio.current;
    if (!soundRef.current || !ctx) return;
    [0, 0.25, 0.5].forEach((t) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.2);
    });
  }, []);

  useEffect(() => {
    load();
    loadStatus();
    const stop = api.onOrdersChange((isNew) => {
      if (isNew) beep();
      // un pequeño margen para que los items del pedido ya estén guardados
      setTimeout(load, 400);
    });
    const tick = setInterval(() => setNow(Date.now()), 30000);
    const poll = setInterval(() => { load(); loadStatus(); }, 60000); // respaldo si se corta el tiempo real
    return () => {
      stop();
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [api, load, loadStatus, beep]);

  function enableSound() {
    if (!audio.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audio.current = new Ctx();
    }
    audio.current.resume();
    setSound(true);
    soundRef.current = true;
    beep();
  }

  async function setStatus(o: Order, status: OrderStatus) {
    setOrders((prev) => prev.map((x) => (x.id === o.id ? { ...x, status } : x)));
    try {
      await api.setOrderStatus(o.id, status);
    } catch (e) {
      setError(`No se pudo actualizar el pedido #${o.number}: ${(e as Error).message}`);
      load();
    }
  }

  async function changeMode(m: StatusMode) {
    setMode(m);
    try {
      await api.updateSettings({ status_mode: m });
    } catch (e) {
      setError((e as Error).message);
    }
    loadStatus();
  }

  const today = startOfToday().getTime();
  const todays = orders.filter((o) => new Date(o.created_at).getTime() >= today);
  const valid = todays.filter((o) => o.status !== "cancelado");
  const sold = valid.reduce((a, o) => a + o.total, 0);
  const pending = orders.filter((o) => !FINAL.includes(o.status)).length;

  const shown =
    filter === "activos" ? orders.filter((o) => !FINAL.includes(o.status)).sort((a, b) => a.number - b.number)
    : filter === "hoy" ? todays
    : orders;

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div className="card flex flex-col gap-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="label !mb-0">Estado del local</span>
            {isOpen !== null && (
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${isOpen ? "bg-wa text-white" : "bg-line text-muted"}`}>
                {isOpen ? "Recibiendo pedidos" : "Cerrado"}
              </span>
            )}
          </div>
          <div className="seg">
            <button type="button" aria-pressed={mode === "auto"} onClick={() => changeMode("auto")}>Según horario</button>
            <button type="button" aria-pressed={mode === "open"} onClick={() => changeMode("open")}>Abrir ya</button>
            <button type="button" aria-pressed={mode === "closed"} onClick={() => changeMode("closed")}>Cerrar ya</button>
          </div>
        </div>
        <div className="card p-4">
          <span className="label">Pedidos de hoy</span>
          <p className="text-3xl font-bold tabular-nums">{valid.length}</p>
          <p className="text-sm text-muted">{pending} sin terminar</p>
        </div>
        <div className="card p-4">
          <span className="label">Vendido hoy</span>
          <p className="text-3xl font-bold tabular-nums">{money(sold)}</p>
          <p className="text-sm text-muted">Sin contar cancelados</p>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="seg w-full max-w-md">
          <button type="button" aria-pressed={filter === "activos"} onClick={() => setFilter("activos")}>En curso ({pending})</button>
          <button type="button" aria-pressed={filter === "hoy"} onClick={() => setFilter("hoy")}>Hoy</button>
          <button type="button" aria-pressed={filter === "semana"} onClick={() => setFilter("semana")}>7 días</button>
        </div>
        {sound ? (
          <span className="text-sm font-semibold text-wa">Aviso sonoro activado</span>
        ) : (
          <button type="button" className="btn btn-outline text-sm" onClick={enableSound}>Activar aviso sonoro</button>
        )}
      </div>

      {error && <p className="rounded-lg border border-danger px-3 py-2 text-sm font-semibold text-danger" role="alert">{error}</p>}

      {loading ? (
        <p className="text-muted">Cargando pedidos…</p>
      ) : shown.length === 0 ? (
        <p className="rounded-xl border-[1.5px] border-dashed border-line p-8 text-center text-muted">
          {filter === "activos" ? "No hay pedidos en curso. Los nuevos aparecen acá solos, sin recargar." : "No hay pedidos en este período."}
        </p>
      ) : (
        <div className="grid items-start gap-3 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
          {shown.map((o) => {
            const next = nextStatus(o);
            return (
              <article key={o.id} className={`card flex flex-col gap-3 p-4 ${o.status === "nuevo" ? "ring-2 ring-brand" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-bold">#{o.number} · {o.customer_name}</p>
                    <p className="text-sm text-muted">
                      {new Date(o.created_at).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })} · {timeAgo(o.created_at, now)}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLE[o.status]}`}>
                    {STATUS_LABEL[o.status]}
                  </span>
                </div>

                <ul className="flex flex-col gap-1 border-y border-dashed border-line py-2.5 text-[14.5px]">
                  {o.order_items.map((it, i) => (
                    <li key={it.id ?? i}>
                      <div className="flex justify-between gap-3">
                        <span><b>{it.quantity} x</b> {it.product_name}{it.variant_name ? ` (${it.variant_name})` : ""}</span>
                        <span className="tabular-nums">{money(it.line_total)}</span>
                      </div>
                      {it.options.length > 0 && (
                        <p className="pl-6 text-[13px] text-muted">+ {it.options.map((x) => x.name).join(", ")}</p>
                      )}
                    </li>
                  ))}
                </ul>

                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt className="text-muted">Entrega</dt>
                  <dd>
                    {DELIVERY_LABEL[o.delivery_method]}
                    {o.delivery_method === "delivery" && o.address && (
                      <>
                        {": "}
                        <a className="font-semibold underline" target="_blank" rel="noopener"
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address)}`}>
                          {o.address}
                        </a>
                      </>
                    )}
                  </dd>
                  <dt className="text-muted">Pago</dt>
                  <dd>
                    {PAYMENT_LABEL[o.payment_method]}
                    {o.cash_amount ? ` · abona con ${money(o.cash_amount)} (vuelto ${money(Math.max(0, o.cash_amount - o.total))})` : ""}
                  </dd>
                  {o.notes && (
                    <>
                      <dt className="text-muted">Notas</dt>
                      <dd className="font-semibold">{o.notes}</dd>
                    </>
                  )}
                </dl>

                <div className="flex items-baseline justify-between border-t-2 border-ink pt-2">
                  <span className="font-semibold">Total</span>
                  <span className="text-lg font-bold tabular-nums">
                    {money(o.total)}
                    {o.delivery_method === "delivery" && o.delivery_fee === null && <span className="ml-1 text-xs font-medium text-muted">+ envío</span>}
                  </span>
                </div>

                {!FINAL.includes(o.status) && (
                  <div className="flex flex-wrap gap-2">
                    {next && (
                      <button type="button" className="btn btn-dark flex-1" onClick={() => setStatus(o, next)}>
                        {NEXT_LABEL[next]}
                      </button>
                    )}
                    {confirmCancel === o.id ? (
                      <>
                        <button type="button" className="btn btn-danger" onClick={() => { setConfirmCancel(null); setStatus(o, "cancelado"); }}>
                          Sí, cancelar
                        </button>
                        <button type="button" className="btn btn-outline" onClick={() => setConfirmCancel(null)}>No</button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-outline" onClick={() => setConfirmCancel(o.id)}>Cancelar</button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
