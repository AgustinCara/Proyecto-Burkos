import type { Product } from "./types";
import { uid } from "./uid";

export type DraftOption = { id: string; name: string; price: number; available: boolean };
export type DraftGroup = { id: string; name: string; min_select: number; max_select: number; options: DraftOption[] };
export type DraftVariant = { id: string; name: string; price: number };
export type Draft = {
  id: string;
  isNew: boolean;
  category_id: string;
  name: string;
  description: string;
  image_url: string | null;
  position: number;
  active: boolean;
  available: boolean;
  variants: DraftVariant[];
  groups: DraftGroup[];
};

export function draftFromProduct(p: Product): Draft {
  return {
    id: p.id,
    isNew: false,
    category_id: p.category_id,
    name: p.name,
    description: p.description,
    image_url: p.image_url,
    position: p.position,
    active: p.active,
    available: p.available,
    variants: p.product_variants.map((v) => ({ id: v.id, name: v.name, price: v.price })),
    groups: p.option_groups.map((g) => ({
      id: g.id,
      name: g.name,
      min_select: g.min_select,
      max_select: g.max_select,
      options: g.options.map((o) => ({ id: o.id, name: o.name, price: o.price, available: o.available })),
    })),
  };
}

export function newDraft(categoryId: string, position: number): Draft {
  return {
    id: uid(),
    isNew: true,
    category_id: categoryId,
    name: "",
    description: "",
    image_url: null,
    position,
    active: true,
    available: true,
    variants: [{ id: uid(), name: "", price: 0 }],
    groups: [],
  };
}

/** Convierte un borrador en producto (para guardar) */
export function productFromDraft(d: Draft): Product {
  return {
    id: d.id,
    category_id: d.category_id,
    name: d.name.trim(),
    description: d.description.trim(),
    image_url: d.image_url,
    position: d.position,
    active: d.active,
    available: d.available,
    product_variants: d.variants.map((v, i) => ({ id: v.id, product_id: d.id, name: v.name.trim(), price: v.price, position: i + 1 })),
    option_groups: d.groups.map((g, i) => ({
      id: g.id,
      product_id: d.id,
      name: g.name.trim(),
      min_select: g.min_select,
      max_select: g.max_select,
      position: i + 1,
      options: g.options.map((o, j) => ({
        id: o.id, group_id: g.id, name: o.name.trim(), price: o.price, available: o.available, position: j + 1,
      })),
    })),
  };
}
