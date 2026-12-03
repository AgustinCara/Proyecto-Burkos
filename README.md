# Pedidos Burko's

Tienda online de pedidos con envío por WhatsApp y panel de administración, con la estética de Burko's (rojo, bordó y crema, borde cuadriculado).

- **Tienda (`/`)**: carta por categorías con fotos, tamaños (Simple / Doble / Triple), extras y combos. Tiene carrito, datos de entrega y pago. Al confirmar, el pedido **se guarda** y se abre WhatsApp con el mensaje armado y el número de pedido.
- **Panel (`/admin`)**: pedidos en tiempo real con aviso sonoro y estados, ventas del día, botón para abrir o cerrar el local, editor de la carta con subida de fotos y ajustes (horario por día, WhatsApp, envío, formas de pago, logo).
- **Seguridad**: los precios se recalculan en la base de datos al crear el pedido. Solo los administradores ven pedidos o editan la carta.

Stack: Next.js 15, Supabase (Postgres, Auth, Storage, Realtime) y Tailwind CSS 4.

---

## 1. Cargar la carta del cliente

Todo lo que cambia de un local a otro está en la carpeta **`carta/`**:

| Archivo | Qué tiene |
|---|---|
| `carta/negocio.json` | Nombre, frase, WhatsApp, dirección, Instagram, horario por día, envío y formas de pago |
| `carta/productos.csv` | Un renglón por producto, o uno por tamaño si tiene varios precios |
| `carta/agregados.csv` | Extras y opciones (medallón extra, combo, gusto de la gaseosa) |
| `public/carta/` | Las fotos. En `productos.csv` va solo el nombre del archivo (`clasica.jpg`) |

Los CSV se abren y se guardan con Excel o Google Sheets (separados por `;` o por `,`, los dos funcionan). Los que vienen cargados son **de ejemplo**: reemplazalos con lo que pase el cliente.

**productos.csv**

```
categoria;producto;descripcion;tamaño;precio;foto
Burgers;Clásica;Medallón smash, cheddar, cebolla y salsa de la casa.;Simple;9000;clasica.jpg
Burgers;Clásica;;Doble;12000;
Papas;Papas cheddar y bacon;Papas grandes con cheddar y bacon.;;8500;papas-cheddar.jpg
```

- Renglones con la misma categoría y el mismo producto se juntan en un producto con varios tamaños.
- Si el producto tiene un solo precio, dejá `tamaño` vacío.
- El precio acepta `9000`, `9.000` o `$ 9.000`.
- El orden de los renglones es el orden en que se ve la carta.

**agregados.csv**

```
aplica_a;grupo;minimo;maximo;opcion;precio
categoria:Burgers;Extras;0;4;Medallón extra;2500
categoria:Burgers;¿La hacés combo?;0;1;Con papas chicas y gaseosa;5500
Gaseosa 500 ml;Gusto;1;1;Cola;0
```

- `aplica_a`: el nombre exacto de un producto, `categoria:Nombre` para todos los de esa categoría, o `*` para todos.
- `minimo` 0 = opcional. `minimo` 1 y `maximo` 1 = el cliente tiene que elegir una (por ejemplo, el gusto).

**Fotos**: cuadradas o apaisadas, de al menos 1000 px de ancho, en JPG o WebP. Nombralas sin espacios ni acentos (`cheese-bacon.jpg`). El logo va en `public/carta/` y su nombre en `"logo"` dentro de `negocio.json`.

Cuando esté todo, corré:

```bash
npm run carta
```

El comando revisa los archivos y te dice en qué renglón hay un error, si lo hay. Genera:

- `src/data/carta.json`, que usa el modo demo.
- `supabase/seed.sql`, para cargar la carta en Supabase.

Después de la carga inicial, el dueño cambia precios, fotos y stock desde el panel, sin tocar archivos.

---

## 2. Modo demo (sin Supabase)

Si no hay variables de Supabase cargadas, el sistema arranca en **modo demo**: tienda y panel completos, con los datos guardados en el navegador.

```bash
npm install
npm run dev
```

Abrí http://localhost:3000 (tienda) y http://localhost:3000/admin (panel) en dos pestañas del mismo navegador.

- El panel no pide usuario y muestra una franja con **Restablecer demo**.
- La demo arranca con el local abierto, para probar a cualquier hora.
- Cada vez que corrés `npm run carta`, la demo arranca de nuevo con la carta nueva.
- El WhatsApp de ejemplo (`5491100000000`) no existe. Para probar el envío, poné el tuyo en Ajustes o en `negocio.json`.

Se puede publicar en Vercel sin variables para que el cliente la pruebe desde el celular. Cada persona ve su propia copia de la demo.

---

## 3. Pasar a producción

### 3.1 Supabase

1. Creá un proyecto en [supabase.com](https://supabase.com), en la región **South America (São Paulo)**.
2. **SQL Editor → New query**: pegá `supabase/schema.sql` y tocá **Run**. Después, en otra query, `supabase/seed.sql`.
3. **Authentication → Users → Add user**: el email y la contraseña del dueño, con *Auto Confirm User* tildado.
4. Hacelo administrador:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'dueño@ejemplo.com';
   ```
5. **Authentication → Sign In / Providers**: desactivá *Allow new users to sign up*.
6. **Project Settings → API**: copiá la *Project URL* y la *anon* (o *publishable*) key.

### 3.2 Variables

```bash
cp .env.example .env.local    # completá las dos variables
npm run dev
```

### 3.3 Vercel

Subí el proyecto a un repositorio privado de GitHub, importalo en [vercel.com](https://vercel.com), cargá las dos variables y tocá **Deploy**. El dominio propio se agrega en **Settings → Domains**.

---

## 4. Uso diario (para el local)

| Quiere… | Dónde |
|---|---|
| Ver y avanzar pedidos | **Pedidos**. Llegan solos. Al empezar el turno, tocá *Activar aviso sonoro*. |
| Abrir o cerrar fuera de horario | **Pedidos → Abrir ya / Cerrar ya**. *Según horario* vuelve al automático. |
| Marcar algo sin stock | **Carta → destildar "Hay stock"** |
| Cambiar precios o fotos | **Carta → Editar** |
| Horario por día, envío, alias | **Ajustes** |

El pedido se guarda antes de que el cliente envíe el WhatsApp. Conviene esperar el mensaje antes de prepararlo.

---

## 5. Estética

- **Colores**: variables de `:root` en `src/app/globals.css` (`--brand` rojo, `--accent-ink` bordó, `--bg` crema, `--checker-*` el borde cuadriculado).
- **Tipografías** (Google Fonts, en `src/app/layout.tsx`): Anton para títulos, Yellowtail para el nombre cuando no hay logo, Barlow para el texto.
- Si un producto no tiene foto, se muestra una ilustración neutra en su lugar.

---

## 6. Estructura

```
carta/                    datos del local y la carta (CSV y JSON)
public/carta/             fotos y logo
scripts/carta.mjs         genera la carta (npm run carta)
supabase/schema.sql       tablas, permisos, horarios, create_order()
supabase/seed.sql         generado: datos del local y la carta
src/data/carta.json       generado: carta del modo demo
src/app/                  tienda y panel (/admin)
src/components/           tienda (Storefront, ProductSheet) y panel
src/lib/api/              capa de datos: supabase.ts (producción) y demo.ts (navegador)
```
