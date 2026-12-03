#!/usr/bin/env node
/**
 * Genera la carta a partir de la carpeta /carta:
 *   carta/negocio.json   datos del local
 *   carta/productos.csv  un renglón por producto (o por tamaño)
 *   carta/agregados.csv  extras y opciones
 *   public/carta/        fotos (el nombre del archivo va en la columna "foto")
 *
 * Salida:
 *   src/data/carta.json  lo usa el modo demo
 *   supabase/seed.sql    para cargar la carta en Supabase
 *
 * Uso: npm run carta
 */
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];

// ---------- utilidades ----------
const norm = (s) => String(s ?? "").trim();
const key = (s) => norm(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "_");

function parseCSV(text, file) {
  text = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const first = text.split("\n", 1)[0];
  const delim = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ";" : ",";
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...data] = rows.filter((r) => r.some((x) => norm(x)));
  if (!header) { errors.push(`${file}: está vacío.`); return []; }
  const cols = header.map(key);
  return data.map((r, i) => {
    const o = { _line: i + 2 };
    cols.forEach((c, j) => { o[c] = norm(r[j]); });
    return o;
  });
}

/** "$ 9.500" → 9500 · "9500,50" → 9501 */
function price(raw, where) {
  const s = norm(raw).replace(/[$\s]/g, "");
  if (s === "") return 0;
  const n = Number(s.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n < 0) { errors.push(`${where}: el precio "${raw}" no es un número.`); return 0; }
  return Math.round(n);
}

function int(raw, where, def) {
  if (norm(raw) === "") return def;
  const n = Number(norm(raw));
  if (!Number.isInteger(n) || n < 0) { errors.push(`${where}: "${raw}" tiene que ser un número entero.`); return def; }
  return n;
}

function photo(raw, where) {
  const f = norm(raw);
  if (!f) return null;
  if (/^https?:\/\//.test(f)) return f;
  if (!existsSync(join(ROOT, "public", "carta", f))) {
    warnings.push(`${where}: falta la foto "public/carta/${f}". Por ahora se muestra sin foto.`);
    return null;
  }
  return `/carta/${f}`;
}

const read = (p) => {
  const full = join(ROOT, p);
  if (!existsSync(full)) { errors.push(`Falta el archivo ${p}.`); return null; }
  return readFileSync(full, "utf8");
};

// ---------- negocio ----------
const DAYS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const negocioRaw = read("carta/negocio.json");
let negocio = {};
try { negocio = negocioRaw ? JSON.parse(negocioRaw) : {}; }
catch (e) { errors.push(`carta/negocio.json tiene un error de formato: ${e.message}`); }

const horario = Object.fromEntries(Object.entries(negocio.horario ?? {}).map(([k, v]) => [key(k), v]));
const schedule = DAYS.map((d) => {
  const v = norm(horario[d]).toLowerCase();
  if (!v || v === "cerrado") return { open: false, from: "19:00", to: "23:00" };
  const m = v.match(/^(\d{1,2})(?::(\d{2}))?\s*(?:-|a|–)\s*(\d{1,2})(?::(\d{2}))?$/);
  if (!m) { errors.push(`negocio.json, horario de ${d}: "${horario[d]}" no se entiende. Usá "10:00-23:00" o "cerrado".`); return { open: false, from: "19:00", to: "23:00" }; }
  const hh = (h, mm) => `${String(Number(h) % 24).padStart(2, "0")}:${mm ?? "00"}`;
  return { open: true, from: hh(m[1], m[2]), to: hh(m[3], m[4]) };
});

const whatsapp = norm(negocio.whatsapp).replace(/\D/g, "");
if (whatsapp.length < 10) errors.push("negocio.json: el WhatsApp tiene que tener código de país y área (ej: 5491112345678).");
if (/^54911?0{6,}$/.test(whatsapp)) warnings.push("negocio.json: el WhatsApp todavía es el de ejemplo. Cargá el real antes de publicar.");

const pagos = negocio.pagos ?? {};
const settings = {
  id: 1,
  name: norm(negocio.nombre) || "Mi local",
  tagline: norm(negocio.frase),
  whatsapp,
  address: norm(negocio.direccion),
  instagram: norm(negocio.instagram).replace(/^@/, ""),
  logo_url: photo(negocio.logo, "negocio.json (logo)"),
  timezone: "America/Argentina/Buenos_Aires",
  schedule,
  status_mode: "auto",
  closed_message: "",
  delivery_enabled: negocio.delivery !== false,
  pickup_enabled: negocio.retiro_en_local !== false,
  delivery_fee: negocio.costo_envio === null || negocio.costo_envio === undefined || negocio.costo_envio === "" ? null : price(negocio.costo_envio, "negocio.json (costo_envio)"),
  min_order: price(negocio.pedido_minimo ?? 0, "negocio.json (pedido_minimo)"),
  pay_cash: pagos.efectivo !== false,
  pay_transfer: pagos.transferencia !== false,
  pay_mercadopago: pagos.mercadopago !== false,
  transfer_alias: norm(negocio.alias_transferencia),
};

// ---------- productos ----------
const categories = [];
const products = new Map(); // nombre en minúsculas → producto
const prodText = read("carta/productos.csv");
for (const r of prodText ? parseCSV(prodText, "productos.csv") : []) {
  const where = `productos.csv, renglón ${r._line}`;
  if (!r.categoria || !r.producto) { errors.push(`${where}: falta la categoría o el producto.`); continue; }
  if (norm(r.precio) === "") { errors.push(`${where}: falta el precio.`); continue; }

  let cat = categories.find((c) => c.name.toLowerCase() === r.categoria.toLowerCase());
  if (!cat) {
    cat = { id: randomUUID(), name: r.categoria, description: "", position: categories.length + 1, active: true, products: [] };
    categories.push(cat);
  }
  const pk = r.producto.toLowerCase();
  let p = products.get(pk);
  if (p && p.category_id !== cat.id) { errors.push(`${where}: "${r.producto}" ya está en otra categoría. Usá nombres distintos.`); continue; }
  if (!p) {
    p = {
      id: randomUUID(), category_id: cat.id, name: r.producto, description: r.descripcion || "",
      image_url: photo(r.foto, where), position: cat.products.length + 1, active: true, available: true,
      product_variants: [], option_groups: [],
    };
    products.set(pk, p);
    cat.products.push(p);
  } else {
    if (!p.description && r.descripcion) p.description = r.descripcion;
    if (!p.image_url && r.foto) p.image_url = photo(r.foto, where);
  }
  const vname = r.tamano || r["tamaño"] || "";
  if (p.product_variants.some((v) => v.name.toLowerCase() === vname.toLowerCase())) {
    errors.push(`${where}: "${r.producto}" tiene el tamaño "${vname || "(sin nombre)"}" repetido.`);
    continue;
  }
  p.product_variants.push({ id: randomUUID(), product_id: p.id, name: vname, price: price(r.precio, where), position: p.product_variants.length + 1 });
}
for (const p of products.values()) {
  if (p.product_variants.length > 1 && p.product_variants.some((v) => !v.name)) {
    errors.push(`productos.csv: "${p.name}" tiene varios precios, así que cada renglón necesita su tamaño (ej: Simple, Doble).`);
  }
}

// ---------- agregados ----------
const agrText = existsSync(join(ROOT, "carta/agregados.csv")) ? read("carta/agregados.csv") : "";
for (const r of agrText ? parseCSV(agrText, "agregados.csv") : []) {
  const where = `agregados.csv, renglón ${r._line}`;
  const target = r.aplica_a;
  if (!target || !r.grupo || !r.opcion) { errors.push(`${where}: faltan "aplica_a", "grupo" u "opcion".`); continue; }
  let list;
  if (target === "*") list = [...products.values()];
  else if (/^categor[ií]a\s*:/i.test(target)) {
    const name = target.split(":").slice(1).join(":").trim().toLowerCase();
    const cat = categories.find((c) => c.name.toLowerCase() === name);
    if (!cat) { errors.push(`${where}: no existe la categoría "${name}" en productos.csv.`); continue; }
    list = cat.products;
  } else {
    const p = products.get(target.toLowerCase());
    if (!p) { errors.push(`${where}: no existe el producto "${target}" en productos.csv.`); continue; }
    list = [p];
  }
  const min = int(r.minimo, where, 0);
  const max = int(r.maximo, where, 1);
  if (max < 1 || min > max) { errors.push(`${where}: revisá mínimo (${min}) y máximo (${max}).`); continue; }
  for (const p of list) {
    let g = p.option_groups.find((x) => x.name.toLowerCase() === r.grupo.toLowerCase());
    if (!g) {
      g = { id: randomUUID(), product_id: p.id, name: r.grupo, min_select: min, max_select: max, position: p.option_groups.length + 1, options: [] };
      p.option_groups.push(g);
    }
    g.options.push({ id: randomUUID(), group_id: g.id, name: r.opcion, price: price(r.precio, where), position: g.options.length + 1, available: true });
  }
}
for (const p of products.values()) {
  for (const g of p.option_groups) {
    if (g.min_select > g.options.length) errors.push(`agregados.csv: "${g.name}" en ${p.name} pide elegir ${g.min_select} pero tiene ${g.options.length} opciones.`);
  }
}
if (!products.size) errors.push("productos.csv no tiene productos.");

// ---------- resultado ----------
if (warnings.length) {
  console.log("\nAvisos:");
  warnings.forEach((w) => console.log("  · " + w));
}
if (errors.length) {
  console.error("\nNo se generó la carta. Corregí esto y volvé a correr npm run carta:");
  errors.forEach((e) => console.error("  ✗ " + e));
  process.exit(1);
}

const generated = new Date().toISOString();
mkdirSync(join(ROOT, "src/data"), { recursive: true });
writeFileSync(join(ROOT, "src/data/carta.json"), JSON.stringify({ generated, settings, categories }, null, 2) + "\n");

// ---------- SQL ----------
const q = (v) => (v === null || v === undefined ? "null" : typeof v === "number" || typeof v === "boolean" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const sql = [];
sql.push(`-- Generado por "npm run carta" el ${generated}. No lo edites a mano: cambiá la carpeta /carta y volvé a generarlo.`);
sql.push("-- Correr DESPUÉS de schema.sql (Supabase → SQL Editor → New query → Run).");
sql.push("-- La carta solo se carga si todavía no hay categorías. Para REEMPLAZAR una carta ya cargada,");
sql.push("-- quitá los dos guiones de la línea siguiente (borra categorías y productos, no los pedidos):");
sql.push("-- delete from public.categories;");
sql.push("");
sql.push("update public.settings set");
const sets = Object.entries(settings).filter(([k]) => k !== "id" && k !== "status_mode" && k !== "closed_message")
  .map(([k, v]) => `  ${k} = ${k === "schedule" ? `${q(JSON.stringify(v))}::jsonb` : q(v)}`);
sql.push(sets.join(",\n") + ",\n  updated_at = now()\nwhere id = 1;");
sql.push("");
sql.push("do $seed$");
sql.push("begin");
sql.push("  if exists (select 1 from public.categories) then");
sql.push("    raise notice 'Ya hay una carta cargada: no se cargó nada. Ver comentario al principio del archivo.';");
sql.push("    return;");
sql.push("  end if;");
for (const c of categories) {
  sql.push(`\n  insert into public.categories (id, name, description, position) values (${q(c.id)}, ${q(c.name)}, ${q(c.description)}, ${c.position});`);
  for (const p of c.products) {
    sql.push(`  insert into public.products (id, category_id, name, description, image_url, position) values (${q(p.id)}, ${q(c.id)}, ${q(p.name)}, ${q(p.description)}, ${q(p.image_url)}, ${p.position});`);
    for (const v of p.product_variants) {
      sql.push(`  insert into public.product_variants (id, product_id, name, price, position) values (${q(v.id)}, ${q(p.id)}, ${q(v.name)}, ${v.price}, ${v.position});`);
    }
    for (const g of p.option_groups) {
      sql.push(`  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values (${q(g.id)}, ${q(p.id)}, ${q(g.name)}, ${g.min_select}, ${g.max_select}, ${g.position});`);
      for (const o of g.options) {
        sql.push(`  insert into public.options (id, group_id, name, price, position) values (${q(o.id)}, ${q(g.id)}, ${q(o.name)}, ${o.price}, ${o.position});`);
      }
    }
  }
}
sql.push("end $seed$;");
writeFileSync(join(ROOT, "supabase/seed.sql"), sql.join("\n") + "\n");

const nVar = [...products.values()].reduce((a, p) => a + p.product_variants.length, 0);
console.log(`\n✓ Carta generada: ${categories.length} categorías, ${products.size} productos, ${nVar} precios.`);
console.log("  · src/data/carta.json (modo demo)");
console.log("  · supabase/seed.sql   (para Supabase)\n");
