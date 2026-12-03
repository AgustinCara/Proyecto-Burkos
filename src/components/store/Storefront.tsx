"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getApi } from "@/lib/api";
import type { Category, CreatedOrder, DeliveryMethod, PaymentMethod, Product, Settings } from "@/lib/types";
import { buildWhatsAppMessage, hoursText, money, PAYMENT_LABEL, whatsappLink } from "@/lib/format";
import { isSimple, lineKey, makeLine, priceFrom, reconcile, type CartLine } from "./cart";
import ProductSheet from "./ProductSheet";

type Props = { settings: Settings; categories: Category[]; isOpen: boolean };

const CART_KEY = "pedido-carrito-v1";
const CUSTOMER_KEY = "pedido-cliente-v1";

function readStorage<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* modo privado o almacenamiento bloqueado */
  }
}

const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^\w]+/g, "-");

export default function Storefront({ settings, categories, isOpen }: Props) {
  const payMethods = useMemo(() => {
    const m: PaymentMethod[] = [];
    if (settings.pay_cash) m.push("efectivo");
    if (settings.pay_transfer) m.push("transferencia");
    if (settings.pay_mercadopago) m.push("mercadopago");
    return m;
  }, [settings]);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [sheet, setSheet] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  const [name, setName] = useState("");
  const [method, setMethod] = useState<DeliveryMethod>(settings.delivery_enabled ? "delivery" : "pickup");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>(payMethods[0] ?? "efectivo");
  const [cash, setCash] = useState("");
  const [notes, setNotes] = useState("");

  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ number: number; link: string } | null>(null);

  // Recuperar carrito y datos del cliente
  useEffect(() => {
    const saved = readStorage<CartLine[]>(CART_KEY);
    if (Array.isArray(saved)) setCart(reconcile(saved, categories));
    const c = readStorage<{ name?: string; address?: string }>(CUSTOMER_KEY);
    if (c?.name) setName(c.name);
    if (c?.address) setAddress(c.address);
    setReady(true);
  }, [categories]);

  useEffect(() => {
    if (ready) writeStorage(CART_KEY, cart);
  }, [cart, ready]);

  const add = useCallback((p: Product, variantId: string, optionIds: string[], qty: number) => {
    const line = makeLine(p, variantId, optionIds, qty);
    if (!line) return;
    setCart((prev) => {
      const i = prev.findIndex((l) => l.key === line.key);
      if (i === -1) return [...prev, line];
      const next = [...prev];
      next[i] = { ...next[i], qty: Math.min(50, next[i].qty + qty) };
      return next;
    });
  }, []);

  const change = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev.flatMap((l) => (l.key !== key ? [l] : l.qty + delta <= 0 ? [] : [{ ...l, qty: Math.min(50, l.qty + delta) }])),
    );
  }, []);

  const count = cart.reduce((a, l) => a + l.qty, 0);
  const subtotal = cart.reduce((a, l) => a + l.unitPrice * l.qty, 0);
  const fee = method === "delivery" ? settings.delivery_fee : 0;
  const total = subtotal + (fee ?? 0);
  const belowMin = settings.min_order > 0 && subtotal < settings.min_order;

  useEffect(() => {
    if (count === 0) setCartOpen(false);
  }, [count]);

  function validate(): string {
    if (!isOpen) return "El local está cerrado en este momento.";
    if (!cart.length) return "Agregá al menos un producto.";
    if (belowMin) return `El pedido mínimo es de ${money(settings.min_order)}.`;
    if (!name.trim()) return "Escribí tu nombre.";
    if (method === "delivery" && !address.trim()) return "Escribí la dirección de entrega.";
    return "";
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setSending(true);
    setError("");
    const form = { customer_name: name, delivery_method: method, address, payment_method: payment, cash_amount: cash, notes };
    let order: CreatedOrder;
    try {
      order = await getApi().createOrder({
        ...form,
        items: cart.map((l) => ({ variant_id: l.variantId, option_ids: l.optionIds, quantity: l.qty })),
      });
    } catch (err) {
      setSending(false);
      setError((err as Error).message || "No se pudo registrar el pedido. Probá de nuevo.");
      return;
    }
    setSending(false);
    const link = whatsappLink(settings.whatsapp, buildWhatsAppMessage(settings, order, form));
    writeStorage(CUSTOMER_KEY, { name: name.trim(), address: address.trim() });
    setCart([]);
    setNotes("");
    setCash("");
    setCartOpen(false);
    setDone({ number: order.number, link });
    window.location.href = link;
  }

  const hours = hoursText(settings);

  return (
    <>
      <header className="relative overflow-hidden bg-brand text-brand-ink">
        <div className="wrap flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-7"
          style={{ paddingTop: "calc(30px + env(safe-area-inset-top, 0px))" }}>
          <div className="flex min-w-0 items-center gap-4">
            {settings.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={settings.logo_url} alt="" className="size-20 shrink-0 rounded-full object-cover ring-4 ring-accent-ink/30 sm:size-24" />
            )}
            <div className="min-w-0">
              <h1 className="font-script text-[clamp(44px,10vw,72px)] leading-[0.9] text-accent [text-shadow:3px_3px_0_rgba(0,0,0,.22)]">
                {settings.name}
              </h1>
              {settings.tagline && (
                <p className="mt-2 font-display text-[clamp(20px,4.4vw,30px)] uppercase leading-none tracking-wide">
                  {settings.tagline}
                </p>
              )}
              <p className="mt-2.5 text-[13.5px] font-semibold opacity-90">
                {[hours, settings.address].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          {settings.instagram && (
            <a href={`https://www.instagram.com/${settings.instagram}`} target="_blank" rel="noopener"
              className="whitespace-nowrap rounded-full border-[1.5px] border-white/55 px-3 py-1.5 font-semibold hover:bg-white/10">
              @{settings.instagram}
            </a>
          )}
        </div>
      </header>
      <div className="checker" aria-hidden="true" />

      {!isOpen && (
        <div className="bg-accent-ink text-accent">
          <p className="wrap py-2.5 text-sm font-semibold">
            {settings.closed_message || `Ahora estamos cerrados. Horario: ${hours}. Podés armar tu pedido y enviarlo cuando abramos.`}
          </p>
        </div>
      )}

      <nav className="sticky z-20 border-b border-line bg-bg" style={{ top: "env(safe-area-inset-top, 0px)" }} aria-label="Categorías">
        <div className="wrap flex gap-2 overflow-x-auto py-2.5 [scrollbar-width:none]">
          {categories.map((c) => (
            <a key={c.id} href={`#${slug(c.name)}`}
              className="flex-none rounded-full border-[1.5px] border-line bg-surface px-3.5 py-1.5 text-sm font-semibold hover:border-ink">
              {c.name}
            </a>
          ))}
        </div>
      </nav>

      <main className="wrap grid items-start gap-8 pb-32 pt-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-8">
          {categories.length === 0 && (
            <p className="rounded-xl border-[1.5px] border-dashed border-line p-6 text-center text-muted">
              Todavía no hay productos cargados en el menú.
            </p>
          )}
          {categories.map((c) => (
            <section key={c.id} id={slug(c.name)} className="scroll-mt-20">
              <h2 className="font-display text-[32px] uppercase leading-none tracking-wide text-brand dark:text-accent">{c.name}</h2>
              {c.description && <p className="mb-3 text-sm text-muted">{c.description}</p>}
              <div className="mt-2 grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(250px,1fr))]">
                {c.products.map((p) => (
                  <ProductCard key={p.id} product={p} cart={cart} onOpen={() => setSheet(p)} onAdd={add} onChange={change} />
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* Pedido: columna fija en escritorio, hoja desde abajo en celular */}
        {cartOpen && <button className="fixed inset-0 z-30 bg-black/45 lg:hidden" aria-label="Cerrar pedido" onClick={() => setCartOpen(false)} />}
        <aside
          aria-label="Tu pedido"
          className={`card fixed inset-x-0 bottom-0 z-40 flex max-h-[88vh] flex-col rounded-b-none rounded-t-2xl transition-transform duration-200 lg:sticky lg:bottom-auto lg:top-[70px] lg:z-auto lg:max-h-[calc(100vh-90px)] lg:translate-y-0 lg:rounded-2xl ${cartOpen ? "translate-y-0" : "translate-y-[105%]"}`}
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
            <h2 className="font-display text-[26px] uppercase leading-none tracking-wide">Tu pedido</h2>
            <button className="text-sm font-semibold text-muted lg:hidden" onClick={() => setCartOpen(false)}>Seguir eligiendo</button>
          </div>

          <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-4 pt-3">
            {cart.length === 0 ? (
              <p className="rounded-xl border-[1.5px] border-dashed border-line px-3 py-5 text-center text-muted">
                Todavía no agregaste nada. Elegí del menú y lo vas a ver acá.
              </p>
            ) : (
              <>
                <ul className="flex flex-col gap-3">
                  {cart.map((l) => (
                    <li key={l.key} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5">
                      <div className="min-w-0">
                        <p className="font-semibold">{l.title}</p>
                        {l.detail && <p className="text-[13px] text-muted">+ {l.detail}</p>}
                      </div>
                      <span className="text-right font-bold tabular-nums">{money(l.unitPrice * l.qty)}</span>
                      <div className="stepper [&_button]:size-7 [&_button]:text-base">
                        <button type="button" onClick={() => change(l.key, -1)} aria-label={`Quitar ${l.title}`}>−</button>
                        <span>{l.qty}</span>
                        <button type="button" onClick={() => change(l.key, 1)} aria-label={`Agregar ${l.title}`}>+</button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-col gap-1 border-t-2 border-ink pt-2.5 tabular-nums">
                  {method === "delivery" && (
                    <div className="flex justify-between text-sm text-muted">
                      <span>Envío</span>
                      <span>{fee === null ? "Se confirma por WhatsApp" : fee === 0 ? "Gratis" : money(fee)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-lg font-bold">
                    <span>Total</span>
                    <span>{money(total)}</span>
                  </div>
                  {belowMin && (
                    <p className="text-sm font-semibold text-danger">
                      El pedido mínimo es de {money(settings.min_order)}. Te faltan {money(settings.min_order - subtotal)}.
                    </p>
                  )}
                </div>

                <form onSubmit={submit} noValidate className="flex flex-col gap-3">
                  <div>
                    <label className="label" htmlFor="nombre">Tu nombre</label>
                    <input id="nombre" className="field" autoComplete="name" value={name} placeholder="Ej: Lucía"
                      onChange={(e) => { setName(e.target.value); setError(""); }} />
                  </div>

                  {settings.delivery_enabled && settings.pickup_enabled && (
                    <div>
                      <span className="label">Entrega</span>
                      <div className="seg">
                        <button type="button" aria-pressed={method === "delivery"} onClick={() => setMethod("delivery")}>Delivery</button>
                        <button type="button" aria-pressed={method === "pickup"} onClick={() => setMethod("pickup")}>Retiro</button>
                      </div>
                    </div>
                  )}

                  {method === "delivery" ? (
                    <div>
                      <label className="label" htmlFor="direccion">Dirección</label>
                      <input id="direccion" className="field" autoComplete="street-address" value={address}
                        placeholder="Calle, número, entre calles"
                        onChange={(e) => { setAddress(e.target.value); setError(""); }} />
                    </div>
                  ) : (
                    <p className="text-sm text-muted">Retirás en {settings.address || "el local"}.</p>
                  )}

                  {payMethods.length > 0 && (
                    <div>
                      <span className="label">Forma de pago</span>
                      <div className="seg">
                        {payMethods.map((m) => (
                          <button key={m} type="button" aria-pressed={payment === m} onClick={() => setPayment(m)}>
                            {m === "transferencia" ? "Transfer." : m === "mercadopago" ? "M. Pago" : PAYMENT_LABEL[m]}
                          </button>
                        ))}
                      </div>
                      {payment === "transferencia" && settings.transfer_alias && (
                        <p className="mt-2 text-sm text-muted">
                          Alias: <span className="select-all font-semibold text-ink">{settings.transfer_alias}</span>
                        </p>
                      )}
                    </div>
                  )}

                  {payment === "efectivo" && (
                    <div>
                      <label className="label" htmlFor="abona">¿Con cuánto abonás? (opcional)</label>
                      <input id="abona" className="field" inputMode="numeric" value={cash} placeholder="Ej: 20000"
                        onChange={(e) => setCash(e.target.value)} />
                    </div>
                  )}

                  <div>
                    <label className="label" htmlFor="notas">Aclaraciones (opcional)</label>
                    <textarea id="notas" className="field min-h-[58px] resize-y" value={notes}
                      placeholder="Ej: sin pepinos, timbre B" onChange={(e) => setNotes(e.target.value)} />
                  </div>

                  {error && <p className="text-sm font-semibold text-danger" role="alert">{error}</p>}

                  <button type="submit" disabled={sending || !isOpen}
                    className="btn bg-wa py-3 text-base text-white hover:brightness-110 disabled:hover:brightness-100">
                    <WhatsAppIcon />
                    {sending ? "Registrando pedido…" : isOpen ? "Enviar pedido por WhatsApp" : "Ahora estamos cerrados"}
                  </button>
                  <p className="text-center text-xs text-muted">
                    Se abre WhatsApp con tu pedido escrito. Envialo para confirmarlo.
                  </p>
                </form>
              </>
            )}
          </div>
        </aside>
      </main>

      {count > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg from-60% to-transparent pt-4 lg:hidden"
          style={{ paddingBottom: "calc(10px + env(safe-area-inset-bottom, 0px))" }}>
          <div className="wrap">
            <button onClick={() => setCartOpen(true)}
              className="flex w-full items-center justify-between rounded-full bg-brand px-5 py-3.5 text-base font-bold text-brand-ink shadow-lg">
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-accent px-2.5 text-sm text-accent-ink">{count}</span>
                Ver pedido
              </span>
              <span className="tabular-nums">{money(total)}</span>
            </button>
          </div>
        </div>
      )}

      <footer className="wrap pb-28 text-sm text-muted lg:pb-10">
        {settings.name}
        {settings.address ? ` · ${settings.address}` : ""} · WhatsApp +{settings.whatsapp}
      </footer>

      {sheet && (
        <ProductSheet product={sheet} onClose={() => setSheet(null)}
          onAdd={(variantId, optionIds, qty) => add(sheet, variantId, optionIds, qty)} />
      )}

      {done && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="card flex w-full max-w-sm flex-col gap-3 p-6 text-center">
            <p className="font-display text-3xl uppercase tracking-wide">Pedido #{done.number}</p>
            <p className="text-muted">
              Lo registramos. Para confirmarlo, envianos el mensaje que se abrió en WhatsApp.
            </p>
            <a href={done.link} className="btn bg-wa py-3 text-white"><WhatsAppIcon /> Abrir WhatsApp</a>
            <button className="btn btn-outline" onClick={() => setDone(null)}>Volver al menú</button>
          </div>
        </div>
      )}
    </>
  );
}

function ProductCard({ product: p, cart, onOpen, onAdd, onChange }: {
  product: Product;
  cart: CartLine[];
  onOpen: () => void;
  onAdd: (p: Product, variantId: string, optionIds: string[], qty: number) => void;
  onChange: (key: string, delta: number) => void;
}) {
  const simple = isSimple(p);
  const key = lineKey(p.product_variants[0].id, []);
  const qtySimple = simple ? cart.find((l) => l.key === key)?.qty ?? 0 : 0;
  const qtyAny = cart.filter((l) => l.productId === p.id).reduce((a, l) => a + l.qty, 0);
  const multi = p.product_variants.length > 1;

  return (
    <article className={`card flex min-w-0 flex-col overflow-hidden ${p.available ? "" : "opacity-60"}`}>
      <button type="button" onClick={p.available ? (simple ? () => onAdd(p, p.product_variants[0].id, [], 1) : onOpen) : undefined}
        className="block" aria-label={`Ver ${p.name}`} tabIndex={-1}>
        {p.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.image_url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
        ) : (
          <PhotoPlaceholder />
        )}
      </button>
      <div className="flex flex-1 flex-col gap-3 p-3.5">
        <div>
          <h3 className="text-[16.5px] font-bold">{p.name}</h3>
          {p.description && <p className="mt-0.5 text-[13.5px] text-muted">{p.description}</p>}
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-dashed border-line pt-2.5">
          <span className="font-bold tabular-nums">
            {multi && <span className="mr-1 text-[13px] font-medium text-muted">desde</span>}
            {money(priceFrom(p))}
          </span>
          {!p.available ? (
            <span className="text-sm font-semibold text-muted">Sin stock</span>
          ) : simple && qtySimple > 0 ? (
            <div className="stepper">
              <button type="button" onClick={() => onChange(key, -1)} aria-label={`Quitar ${p.name}`}>−</button>
              <span>{qtySimple}</span>
              <button type="button" onClick={() => onChange(key, 1)} aria-label={`Agregar ${p.name}`}>+</button>
            </div>
          ) : (
            <button type="button" className="btn btn-dark px-3.5 py-1.5 text-sm"
              onClick={simple ? () => onAdd(p, p.product_variants[0].id, [], 1) : onOpen}>
              {simple ? "Agregar" : qtyAny > 0 ? `Agregar otra (${qtyAny})` : "Elegir"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/** Lugar de la foto mientras el local no cargue la suya */
function PhotoPlaceholder() {
  return (
    <div className="grid aspect-[4/3] w-full place-items-center bg-[var(--photo-bg)] text-[var(--photo-ink)]">
      <svg viewBox="0 0 64 64" className="w-16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 28c0-10 10-17 22-17s22 7 22 17z" />
        <path d="M8 36h48" />
        <path d="M10 36l5 5 5-5 5 5 5-5 5 5 5-5 5 5 5-5" />
        <path d="M10 46h44v2a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" />
        <path d="M24 20h.01M32 17h.01M40 20h.01" />
      </svg>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 flex-none">
      <path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}
