import { sortMenu, type Category, type CreatedOrder, type Order, type OrderItem, type Settings } from "../types";
import { productFromDraft } from "../draft";
import { isOpenAt } from "../hours";
import { resizeImage } from "../image";
import { uid } from "../uid";
import { money } from "../format";
import { CARTA_VERSION, DEMO_SETTINGS, demoMenu } from "./demo-data";
import type { Api } from "./types";

/**
 * Modo demo: el menú, los ajustes y los pedidos se guardan en el navegador (localStorage).
 * La tienda y el panel comparten los datos solo si se abren en el mismo navegador.
 */
type DemoDb = { version: string; settings: Settings; categories: Category[]; orders: Order[]; nextNumber: number };

const KEY = "pedidos-demo-db-v2";
const EVENT = "pedidos-demo-change";
let memory: DemoDb | null = null;

function seed(): DemoDb {
  return { version: CARTA_VERSION, settings: { ...DEMO_SETTINGS }, categories: demoMenu(), orders: [], nextNumber: 1 };
}

function read(): DemoDb {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw) as DemoDb;
      // Si se regeneró la carta con "npm run carta", la demo arranca de nuevo con la carta nueva
      if (db.version === CARTA_VERSION) return db;
    }
  } catch {
    /* almacenamiento bloqueado o dañado */
  }
  if (!memory) {
    memory = seed();
    write(memory);
  }
  return memory;
}

function write(db: DemoDb) {
  memory = db;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error("No hay más espacio en este navegador para la demo. Usá fotos más livianas o restablecé la demo.");
  }
  try {
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* sin ventana */
  }
}

function update(fn: (db: DemoDb) => void) {
  const db = read();
  fn(db);
  write(db);
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const delay = () => new Promise((r) => setTimeout(r, 120)); // para que se sienta como un servidor

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("No se pudo leer la imagen."));
    r.readAsDataURL(blob);
  });
}

export function resetDemo() {
  memory = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nada */
  }
  read();
}

export function demoApi(): Api {
  return {
    demo: true,

    async getSettings() {
      return clone(read().settings);
    },
    async updateSettings(patch) {
      update((db) => { db.settings = { ...db.settings, ...patch, id: 1 }; });
    },
    async isOpen() {
      return isOpenAt(read().settings);
    },

    async getMenu() {
      return sortMenu(clone(read().categories));
    },
    async addCategory(name, position) {
      update((db) => { db.categories.push({ id: uid(), name, description: "", position, active: true, products: [] }); });
    },
    async updateCategory(id, patch) {
      update((db) => { db.categories = db.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)); });
    },
    async deleteCategory(id) {
      update((db) => { db.categories = db.categories.filter((c) => c.id !== id); });
    },
    async reorder(kind, items) {
      const pos = new Map(items.map((i) => [i.id, i.position]));
      update((db) => {
        if (kind === "categories") db.categories.forEach((c) => { c.position = pos.get(c.id) ?? c.position; });
        else db.categories.forEach((c) => c.products.forEach((p) => { p.position = pos.get(p.id) ?? p.position; }));
      });
    },
    async updateProduct(id, patch) {
      update((db) => db.categories.forEach((c) => {
        c.products = c.products.map((p) => (p.id === id ? { ...p, ...patch } : p));
      }));
    },
    async saveProduct(d) {
      const p = productFromDraft(d);
      update((db) => {
        db.categories.forEach((c) => { c.products = c.products.filter((x) => x.id !== p.id); });
        const target = db.categories.find((c) => c.id === p.category_id);
        if (!target) throw new Error("La categoría ya no existe.");
        target.products.push(p);
      });
      await delay();
    },
    async deleteProduct(id) {
      update((db) => db.categories.forEach((c) => { c.products = c.products.filter((p) => p.id !== id); }));
    },
    async uploadImage(file, kind) {
      // Más chicas que en producción: el navegador guarda poco espacio
      const blob = await resizeImage(file, kind === "logo" ? 300 : 640, 0.72);
      return blobToDataUrl(blob);
    },

    async createOrder(p) {
      await delay();
      const db = read();
      const s = db.settings;
      if (!isOpenAt(s)) throw new Error("El local está cerrado en este momento.");

      const name = p.customer_name.trim().slice(0, 80);
      if (!name) throw new Error("Escribí tu nombre.");
      if (!(p.delivery_method === "delivery" && s.delivery_enabled) && !(p.delivery_method === "pickup" && s.pickup_enabled)) {
        throw new Error("Elegí una forma de entrega válida.");
      }
      const address = p.address.trim().slice(0, 200);
      if (p.delivery_method === "delivery" && !address) throw new Error("Escribí la dirección de entrega.");
      const payOk = (p.payment_method === "efectivo" && s.pay_cash) || (p.payment_method === "transferencia" && s.pay_transfer)
        || (p.payment_method === "mercadopago" && s.pay_mercadopago);
      if (!payOk) throw new Error("Elegí una forma de pago válida.");
      if (!p.items.length) throw new Error("El pedido está vacío.");

      const products = db.categories.filter((c) => c.active).flatMap((c) => c.products).filter((x) => x.active && x.available);
      const items: OrderItem[] = [];
      for (const it of p.items) {
        if (!Number.isInteger(it.quantity) || it.quantity < 1 || it.quantity > 50) throw new Error("Hay una cantidad inválida.");
        const prod = products.find((x) => x.product_variants.some((v) => v.id === it.variant_id));
        const variant = prod?.product_variants.find((v) => v.id === it.variant_id);
        if (!prod || !variant) throw new Error("Un producto del pedido ya no está disponible. Actualizá la página.");
        const opts = prod.option_groups.flatMap((g) => g.options.map((o) => ({ ...o, group: g.name })))
          .filter((o) => it.option_ids.includes(o.id) && o.available);
        if (opts.length !== it.option_ids.length) throw new Error(`Una opción de "${prod.name}" ya no está disponible. Actualizá la página.`);
        for (const g of prod.option_groups) {
          const n = g.options.filter((o) => it.option_ids.includes(o.id)).length;
          if (n < g.min_select || n > g.max_select) throw new Error(`Revisá "${g.name}" en ${prod.name}.`);
        }
        const unit = variant.price + opts.reduce((a, o) => a + o.price, 0);
        items.push({
          product_id: prod.id, product_name: prod.name, variant_name: variant.name,
          options: opts.map((o) => ({ group: o.group, name: o.name, price: o.price })),
          unit_price: unit, quantity: it.quantity, line_total: unit * it.quantity,
        });
      }

      const subtotal = items.reduce((a, i) => a + i.line_total, 0);
      if (subtotal < s.min_order) throw new Error(`El pedido mínimo es de ${money(s.min_order)}.`);
      const fee = p.delivery_method === "delivery" ? s.delivery_fee : 0;
      const cash = parseInt(p.cash_amount.replace(/\D/g, "").slice(0, 9), 10);

      const order: Order = {
        id: uid(),
        number: db.nextNumber,
        created_at: new Date().toISOString(),
        status: "nuevo",
        customer_name: name,
        customer_phone: "",
        delivery_method: p.delivery_method,
        address: p.delivery_method === "delivery" ? address : "",
        payment_method: p.payment_method,
        cash_amount: p.payment_method === "efectivo" && Number.isFinite(cash) ? cash : null,
        notes: p.notes.trim().slice(0, 500),
        subtotal,
        delivery_fee: fee,
        total: subtotal + (fee ?? 0),
        order_items: items.map((i) => ({ ...i, id: uid() })),
      };
      db.orders.unshift(order);
      db.orders = db.orders.slice(0, 300);
      db.nextNumber += 1;
      write(db);

      const created: CreatedOrder = {
        id: order.id, number: order.number, subtotal, delivery_fee: fee, total: order.total, items,
      };
      return created;
    },
    async listOrders(sinceISO) {
      const since = new Date(sinceISO).getTime();
      return clone(read().orders.filter((o) => new Date(o.created_at).getTime() >= since));
    },
    async setOrderStatus(id, status) {
      update((db) => { db.orders = db.orders.map((o) => (o.id === id ? { ...o, status } : o)); });
    },
    onOrdersChange(cb) {
      let last = read().nextNumber;
      const check = () => {
        const db = read();
        cb(db.nextNumber > last);
        last = db.nextNumber;
      };
      const onStorage = (e: StorageEvent) => { if (e.key === KEY) check(); };
      window.addEventListener("storage", onStorage); // cambios desde otra pestaña (la tienda)
      window.addEventListener(EVENT, check); // cambios desde esta misma pestaña
      return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(EVENT, check);
      };
    },
  };
}
