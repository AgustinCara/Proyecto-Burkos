import type { Category, CreatedOrder, DeliveryMethod, Order, OrderStatus, PaymentMethod, Product, Settings } from "../types";
import type { Draft } from "../draft";

export type OrderPayload = {
  customer_name: string;
  delivery_method: DeliveryMethod;
  address: string;
  payment_method: PaymentMethod;
  cash_amount: string;
  notes: string;
  items: { variant_id: string; option_ids: string[]; quantity: number }[];
};

export type CategoryPatch = Partial<Pick<Category, "name" | "description" | "active">>;
export type ProductPatch = Partial<Pick<Product, "active" | "available">>;

/** Todo lo que la tienda y el panel necesitan de la base de datos. Los errores se lanzan como Error con mensaje en castellano. */
export type Api = {
  demo: boolean;

  getSettings(): Promise<Settings>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  isOpen(): Promise<boolean>;

  /** Menú completo, incluidas categorías y productos ocultos, ya ordenado */
  getMenu(): Promise<Category[]>;
  addCategory(name: string, position: number): Promise<void>;
  updateCategory(id: string, patch: CategoryPatch): Promise<void>;
  deleteCategory(id: string): Promise<void>;
  reorder(kind: "categories" | "products", items: { id: string; position: number }[]): Promise<void>;
  updateProduct(id: string, patch: ProductPatch): Promise<void>;
  saveProduct(d: Draft): Promise<void>;
  deleteProduct(id: string): Promise<void>;
  /** Achica la foto y devuelve la URL para guardar */
  uploadImage(file: File, kind: "producto" | "logo"): Promise<string>;

  createOrder(p: OrderPayload): Promise<CreatedOrder>;
  listOrders(sinceISO: string): Promise<Order[]>;
  setOrderStatus(id: string, status: OrderStatus): Promise<void>;
  /** Avisa cuando cambian los pedidos. Devuelve la función para dejar de escuchar. */
  onOrdersChange(cb: (newOrder: boolean) => void): () => void;
};
