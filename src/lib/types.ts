export type DayHours = { open: boolean; from: string; to: string };

export type StatusMode = "auto" | "open" | "closed";

export type Settings = {
  id: number;
  name: string;
  tagline: string;
  whatsapp: string;
  address: string;
  instagram: string;
  logo_url: string | null;
  timezone: string;
  /** 7 posiciones: 0=domingo ... 6=sábado */
  schedule: DayHours[];
  status_mode: StatusMode;
  closed_message: string;
  delivery_enabled: boolean;
  pickup_enabled: boolean;
  delivery_fee: number | null;
  min_order: number;
  pay_cash: boolean;
  pay_transfer: boolean;
  pay_mercadopago: boolean;
  transfer_alias: string;
};

export type Option = {
  id: string;
  group_id: string;
  name: string;
  price: number;
  position: number;
  available: boolean;
};

export type OptionGroup = {
  id: string;
  product_id: string;
  name: string;
  min_select: number;
  max_select: number;
  position: number;
  options: Option[];
};

export type Variant = {
  id: string;
  product_id: string;
  name: string;
  price: number;
  position: number;
};

export type Product = {
  id: string;
  category_id: string;
  name: string;
  description: string;
  image_url: string | null;
  position: number;
  active: boolean;
  available: boolean;
  product_variants: Variant[];
  option_groups: OptionGroup[];
};

export type Category = {
  id: string;
  name: string;
  description: string;
  position: number;
  active: boolean;
  products: Product[];
};

export type OrderStatus = "nuevo" | "preparando" | "listo" | "en_camino" | "entregado" | "cancelado";
export type DeliveryMethod = "delivery" | "pickup";
export type PaymentMethod = "efectivo" | "transferencia" | "mercadopago";

export type OrderItemOption = { group: string; name: string; price: number };

export type OrderItem = {
  id?: string;
  product_id: string | null;
  product_name: string;
  variant_name: string;
  options: OrderItemOption[];
  unit_price: number;
  quantity: number;
  line_total: number;
};

export type Order = {
  id: string;
  number: number;
  created_at: string;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  delivery_method: DeliveryMethod;
  address: string;
  payment_method: PaymentMethod;
  cash_amount: number | null;
  notes: string;
  subtotal: number;
  delivery_fee: number | null;
  total: number;
  order_items: OrderItem[];
};

/** Respuesta de la función create_order */
export type CreatedOrder = {
  id: string;
  number: number;
  subtotal: number;
  delivery_fee: number | null;
  total: number;
  items: OrderItem[];
};

/** Consulta anidada del menú completo */
export const MENU_SELECT =
  "*, products(*, product_variants(*), option_groups(*, options(*)))";

/** Ordena el menú por posición en todos los niveles */
export function sortMenu(categories: Category[]): Category[] {
  const byPos = <T extends { position: number }>(a: T, b: T) => a.position - b.position;
  return [...categories].sort(byPos).map((c) => ({
    ...c,
    products: [...(c.products ?? [])].sort(byPos).map((p) => ({
      ...p,
      product_variants: [...(p.product_variants ?? [])].sort(byPos),
      option_groups: [...(p.option_groups ?? [])].sort(byPos).map((g) => ({
        ...g,
        options: [...(g.options ?? [])].sort(byPos),
      })),
    })),
  }));
}
