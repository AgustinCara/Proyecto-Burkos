import type { CreatedOrder, DeliveryMethod, OrderStatus, PaymentMethod, Settings } from "./types";

export function money(n: number): string {
  return "$" + Math.round(n).toLocaleString("es-AR");
}

export const DAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

const short = (t: string) => {
  const [h, m] = t.slice(0, 5).split(":");
  return m === "00" ? String(Number(h)) : `${Number(h)}:${m}`;
};

/** Agrupa días seguidos con el mismo horario: "Lun a Vie 10–23 h · Sáb y Dom 17–23 h" */
export function hoursText(s: Pick<Settings, "schedule">): string {
  const week = [1, 2, 3, 4, 5, 6, 0];
  const groups: { days: number[]; label: string }[] = [];
  for (const d of week) {
    const h = s.schedule[d];
    if (!h?.open) { groups.push({ days: [], label: "" }); continue; }
    const label = `${short(h.from)}–${short(h.to)} h`;
    const last = groups[groups.length - 1];
    if (last && last.label === label && last.days.length) last.days.push(d);
    else groups.push({ days: [d], label });
  }
  return groups
    .filter((g) => g.days.length)
    .map((g) => {
      const f = DAY_SHORT[g.days[0]], l = DAY_SHORT[g.days[g.days.length - 1]];
      const days = g.days.length === 1 ? f : g.days.length === 2 ? `${f} y ${l}` : `${f} a ${l}`;
      return `${days} ${g.label}`;
    })
    .join(" · ");
}

export const DELIVERY_LABEL: Record<DeliveryMethod, string> = {
  delivery: "Delivery",
  pickup: "Retiro en el local",
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  mercadopago: "Mercado Pago",
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  nuevo: "Nuevo",
  preparando: "En preparación",
  listo: "Listo para retirar",
  en_camino: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

export function whatsappLink(phone: string, text: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

type OrderForm = {
  customer_name: string;
  delivery_method: DeliveryMethod;
  address: string;
  payment_method: PaymentMethod;
  cash_amount: string;
  notes: string;
};

/** Mensaje de WhatsApp armado con los precios que devolvió la base */
export function buildWhatsAppMessage(settings: Settings, order: CreatedOrder, form: OrderForm): string {
  const lines: string[] = [];
  lines.push(`¡Hola ${settings.name}! Quiero hacer un pedido.`);
  lines.push(`*Pedido #${order.number}*`);
  lines.push("");
  for (const it of order.items) {
    const name = it.variant_name ? `${it.product_name} (${it.variant_name})` : it.product_name;
    lines.push(`• ${it.quantity} x ${name}: ${money(it.line_total)}`);
    for (const o of it.options) lines.push(`   + ${o.name}`);
  }
  lines.push("");
  if (form.delivery_method === "delivery") {
    lines.push(`Subtotal: ${money(order.subtotal)}`);
    lines.push(order.delivery_fee === null ? "Envío: a confirmar" : `Envío: ${money(order.delivery_fee)}`);
  }
  lines.push(`*Total: ${money(order.total)}*${form.delivery_method === "delivery" && order.delivery_fee === null ? " + envío" : ""}`);
  lines.push("");
  lines.push(`*Nombre:* ${form.customer_name.trim()}`);
  lines.push(`*Entrega:* ${DELIVERY_LABEL[form.delivery_method]}`);
  if (form.delivery_method === "delivery") lines.push(`*Dirección:* ${form.address.trim()}`);
  let pay = PAYMENT_LABEL[form.payment_method];
  const cash = form.cash_amount.replace(/\D/g, "");
  if (form.payment_method === "efectivo" && cash) pay += ` (abono con ${money(Number(cash))})`;
  lines.push(`*Pago:* ${pay}`);
  if (form.notes.trim()) lines.push(`*Aclaraciones:* ${form.notes.trim()}`);
  return lines.join("\n");
}
