-- =====================================================================
-- Sistema de pedidos · Esquema de base de datos (Supabase / Postgres)
-- Ejecutar completo en: Supabase → SQL Editor → New query → Run
-- Se puede volver a correr sin romper nada (idempotente).
-- =====================================================================

-- ---------- Administradores ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Ajustes del local (una sola fila) ----------
create table if not exists public.settings (
  id               int primary key default 1 check (id = 1),
  name             text not null default 'Mi pizzería',
  tagline          text not null default '',
  whatsapp         text not null default '',          -- 549 + área + número, sin + ni espacios
  address          text not null default '',
  instagram        text not null default '',          -- usuario sin @
  logo_url         text,
  timezone         text not null default 'America/Argentina/Buenos_Aires',
  -- Horario por día. 7 posiciones: 0=domingo ... 6=sábado. Si "to" es menor que "from", cruza la medianoche.
  schedule         jsonb not null default '[{"open":false,"from":"19:00","to":"23:00"},{"open":false,"from":"19:00","to":"23:00"},{"open":false,"from":"19:00","to":"23:00"},{"open":false,"from":"19:00","to":"23:00"},{"open":false,"from":"19:00","to":"23:00"},{"open":false,"from":"19:00","to":"23:00"},{"open":false,"from":"19:00","to":"23:00"}]'
                   check (jsonb_typeof(schedule) = 'array' and jsonb_array_length(schedule) = 7),
  status_mode      text not null default 'auto' check (status_mode in ('auto','open','closed')),
  closed_message   text not null default '',
  delivery_enabled boolean not null default true,
  pickup_enabled   boolean not null default true,
  delivery_fee     int check (delivery_fee >= 0),      -- null = "se confirma por WhatsApp"
  min_order        int not null default 0 check (min_order >= 0),
  pay_cash         boolean not null default true,
  pay_transfer     boolean not null default true,
  pay_mercadopago  boolean not null default true,
  transfer_alias   text not null default '',
  updated_at       timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ---------- Menú ----------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text not null default '',
  position    int not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories on delete cascade,
  name        text not null,
  description text not null default '',
  image_url   text,
  position    int not null default 0,
  active      boolean not null default true,   -- visible en el menú
  available   boolean not null default true,   -- false = "sin stock" (se ve pero no se puede pedir)
  created_at  timestamptz not null default now()
);
create index if not exists products_category_idx on public.products (category_id);

-- Variantes: tamaños o presentaciones con su precio (ej: Entera / Media, Unidad / Docena).
-- Un producto con un solo precio tiene una variante con nombre vacío.
create table if not exists public.product_variants (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products on delete cascade,
  name       text not null default '',
  price      int not null check (price >= 0),
  position   int not null default 0
);
create index if not exists variants_product_idx on public.product_variants (product_id);

-- Grupos de opciones: agregados (elegir 0 a 3) o elecciones obligatorias (elegir 1).
create table if not exists public.option_groups (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products on delete cascade,
  name       text not null,
  min_select int not null default 0,
  max_select int not null default 1,
  position   int not null default 0,
  check (min_select >= 0 and max_select >= 1 and max_select >= min_select)
);
create index if not exists groups_product_idx on public.option_groups (product_id);

create table if not exists public.options (
  id        uuid primary key default gen_random_uuid(),
  group_id  uuid not null references public.option_groups on delete cascade,
  name      text not null,
  price     int not null default 0 check (price >= 0),
  position  int not null default 0,
  available boolean not null default true
);
create index if not exists options_group_idx on public.options (group_id);

-- ---------- Pedidos ----------
create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  number          bigint generated always as identity,
  created_at      timestamptz not null default now(),
  status          text not null default 'nuevo'
                  check (status in ('nuevo','preparando','listo','en_camino','entregado','cancelado')),
  customer_name   text not null,
  customer_phone  text not null default '',
  delivery_method text not null check (delivery_method in ('delivery','pickup')),
  address         text not null default '',
  payment_method  text not null check (payment_method in ('efectivo','transferencia','mercadopago')),
  cash_amount     int,
  notes           text not null default '',
  subtotal        int not null,
  delivery_fee    int,            -- null = a confirmar
  total           int not null
);
create index if not exists orders_created_idx on public.orders (created_at desc);

create table if not exists public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders on delete cascade,
  product_id   uuid references public.products on delete set null,
  product_name text not null,
  variant_name text not null default '',
  options      jsonb not null default '[]',   -- [{group, name, price}]
  unit_price   int not null,
  quantity     int not null,
  line_total   int not null
);
create index if not exists order_items_order_idx on public.order_items (order_id);

-- ---------- Seguridad (RLS) ----------
alter table public.admins           enable row level security;
alter table public.settings         enable row level security;
alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.product_variants enable row level security;
alter table public.option_groups    enable row level security;
alter table public.options          enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;

do $$
declare t text;
begin
  -- borrar políticas previas para poder re-ejecutar el script
  for t in select unnest(array['admins','settings','categories','products','product_variants','option_groups','options','orders','order_items']) loop
    execute format('drop policy if exists "admin_all" on public.%I', t);
    execute format('drop policy if exists "public_read" on public.%I', t);
  end loop;
  drop policy if exists "self_read" on public.admins;
end $$;

create policy "self_read" on public.admins for select using (user_id = auth.uid());

-- Lectura pública del menú y los ajustes
create policy "public_read" on public.settings         for select using (true);
create policy "public_read" on public.categories       for select using (active);
create policy "public_read" on public.products         for select using (active);
create policy "public_read" on public.product_variants for select using (true);
create policy "public_read" on public.option_groups    for select using (true);
create policy "public_read" on public.options          for select using (true);

-- El administrador puede todo
create policy "admin_all" on public.settings         for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all" on public.categories       for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all" on public.products         for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all" on public.product_variants for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all" on public.option_groups    for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all" on public.options          for all using (public.is_admin()) with check (public.is_admin());
-- Los pedidos solo los ve y modifica el admin. Los clientes los crean con create_order().
create policy "admin_all" on public.orders           for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all" on public.order_items      for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Fotos (Storage) ----------
insert into storage.buckets (id, name, public)
values ('menu', 'menu', true)
on conflict (id) do update set public = true;

drop policy if exists "menu_public_read"  on storage.objects;
drop policy if exists "menu_admin_insert" on storage.objects;
drop policy if exists "menu_admin_update" on storage.objects;
drop policy if exists "menu_admin_delete" on storage.objects;
create policy "menu_public_read"  on storage.objects for select using (bucket_id = 'menu');
create policy "menu_admin_insert" on storage.objects for insert with check (bucket_id = 'menu' and public.is_admin());
create policy "menu_admin_update" on storage.objects for update using (bucket_id = 'menu' and public.is_admin());
create policy "menu_admin_delete" on storage.objects for delete using (bucket_id = 'menu' and public.is_admin());

-- ---------- ¿Está abierto? ----------
create or replace function public.store_is_open()
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare
  s      public.settings;
  v_now  timestamp;
  v_day  int;
  v_time time;
  v_d    jsonb;
  v_y    jsonb;
begin
  select * into s from public.settings where id = 1;
  if s.status_mode = 'open' then return true; end if;
  if s.status_mode = 'closed' then return false; end if;

  v_now  := now() at time zone s.timezone;
  v_day  := extract(dow from v_now)::int;
  v_time := v_now::time;
  v_d    := s.schedule -> v_day;
  v_y    := s.schedule -> ((v_day + 6) % 7);

  if coalesce((v_d->>'open')::boolean, false) then
    if (v_d->>'to')::time > (v_d->>'from')::time then
      if v_time >= (v_d->>'from')::time and v_time < (v_d->>'to')::time then return true; end if;
    elsif v_time >= (v_d->>'from')::time then
      return true;
    end if;
  end if;

  -- turno de ayer que cruzó la medianoche
  if coalesce((v_y->>'open')::boolean, false)
     and (v_y->>'to')::time <= (v_y->>'from')::time
     and v_time < (v_y->>'to')::time then
    return true;
  end if;
  return false;
end $$;

-- ---------- Crear pedido (lo llama la tienda) ----------
-- Recalcula todos los precios desde la base: el cliente no puede mandar precios propios.
create or replace function public.create_order(p jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  s          public.settings;
  v_item     jsonb;
  v_variant  record;
  v_group    record;
  v_qty      int;
  v_opt_ids  uuid[];
  v_count    int;
  v_opts     jsonb;
  v_opt_sum  int;
  v_unit     int;
  v_subtotal int := 0;
  v_fee      int;
  v_items    jsonb := '[]'::jsonb;
  v_name     text;
  v_method   text;
  v_addr     text;
  v_pay      text;
  v_cash     int;
  v_order    public.orders;
begin
  select * into s from public.settings where id = 1;

  if not public.store_is_open() then
    raise exception 'El local está cerrado en este momento.';
  end if;

  v_name := left(trim(coalesce(p->>'customer_name', '')), 80);
  if v_name = '' then raise exception 'Escribí tu nombre.'; end if;

  v_method := coalesce(p->>'delivery_method', '');
  if v_method not in ('delivery', 'pickup')
     or (v_method = 'delivery' and not s.delivery_enabled)
     or (v_method = 'pickup' and not s.pickup_enabled) then
    raise exception 'Elegí una forma de entrega válida.';
  end if;

  v_addr := left(trim(coalesce(p->>'address', '')), 200);
  if v_method = 'delivery' and v_addr = '' then raise exception 'Escribí la dirección de entrega.'; end if;

  v_pay := coalesce(p->>'payment_method', '');
  if not ((v_pay = 'efectivo' and s.pay_cash)
       or (v_pay = 'transferencia' and s.pay_transfer)
       or (v_pay = 'mercadopago' and s.pay_mercadopago)) then
    raise exception 'Elegí una forma de pago válida.';
  end if;

  v_cash := nullif(left(regexp_replace(coalesce(p->>'cash_amount', ''), '\D', '', 'g'), 9), '')::int;
  if v_pay <> 'efectivo' then v_cash := null; end if;

  if coalesce(jsonb_typeof(p->'items'), '') <> 'array'
     or jsonb_array_length(p->'items') = 0
     or jsonb_array_length(p->'items') > 60 then
    raise exception 'El pedido está vacío.';
  end if;

  for v_item in select * from jsonb_array_elements(p->'items') loop
    v_qty := nullif(v_item->>'quantity', '')::int;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'Hay una cantidad inválida.'; end if;

    select pv.price, pv.name as variant_name, pr.id as product_id, pr.name as product_name
      into v_variant
      from public.product_variants pv
      join public.products pr  on pr.id = pv.product_id
      join public.categories c on c.id = pr.category_id
     where pv.id = (v_item->>'variant_id')::uuid
       and pr.active and pr.available and c.active;
    if not found then
      raise exception 'Un producto del pedido ya no está disponible. Actualizá la página.';
    end if;

    select coalesce(array_agg(x::uuid), '{}') into v_opt_ids
      from jsonb_array_elements_text(coalesce(v_item->'option_ids', '[]'::jsonb)) x;

    select count(distinct o.id) into v_count
      from public.options o join public.option_groups g on g.id = o.group_id
     where o.id = any (v_opt_ids) and g.product_id = v_variant.product_id and o.available;
    if v_count <> cardinality(v_opt_ids) then
      raise exception 'Una opción de "%" ya no está disponible. Actualizá la página.', v_variant.product_name;
    end if;

    for v_group in
      select g.id, g.name, g.min_select, g.max_select
        from public.option_groups g where g.product_id = v_variant.product_id
    loop
      select count(*) into v_count from public.options o
       where o.group_id = v_group.id and o.id = any (v_opt_ids);
      if v_count < v_group.min_select or v_count > v_group.max_select then
        raise exception 'Revisá "%" en %.', v_group.name, v_variant.product_name;
      end if;
    end loop;

    select coalesce(jsonb_agg(jsonb_build_object('group', g.name, 'name', o.name, 'price', o.price)
                              order by g.position, o.position), '[]'::jsonb),
           coalesce(sum(o.price), 0)::int
      into v_opts, v_opt_sum
      from public.options o join public.option_groups g on g.id = o.group_id
     where o.id = any (v_opt_ids);

    v_unit := v_variant.price + v_opt_sum;
    v_subtotal := v_subtotal + v_unit * v_qty;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'product_id',   v_variant.product_id,
      'product_name', v_variant.product_name,
      'variant_name', v_variant.variant_name,
      'options',      v_opts,
      'unit_price',   v_unit,
      'quantity',     v_qty,
      'line_total',   v_unit * v_qty));
  end loop;

  if v_subtotal < s.min_order then
    raise exception 'El pedido mínimo es de $%.', s.min_order;
  end if;

  v_fee := case when v_method = 'delivery' then s.delivery_fee else 0 end;

  insert into public.orders (customer_name, customer_phone, delivery_method, address, payment_method,
                             cash_amount, notes, subtotal, delivery_fee, total)
  values (v_name, left(coalesce(p->>'customer_phone', ''), 30), v_method,
          case when v_method = 'delivery' then v_addr else '' end, v_pay,
          v_cash, left(trim(coalesce(p->>'notes', '')), 500), v_subtotal, v_fee,
          v_subtotal + coalesce(v_fee, 0))
  returning * into v_order;

  insert into public.order_items (order_id, product_id, product_name, variant_name, options,
                                  unit_price, quantity, line_total)
  select v_order.id, (i->>'product_id')::uuid, i->>'product_name', i->>'variant_name', i->'options',
         (i->>'unit_price')::int, (i->>'quantity')::int, (i->>'line_total')::int
    from jsonb_array_elements(v_items) i;

  return jsonb_build_object(
    'id', v_order.id, 'number', v_order.number,
    'subtotal', v_subtotal, 'delivery_fee', v_fee, 'total', v_order.total,
    'items', v_items);
end $$;

revoke all on function public.create_order(jsonb) from public;
grant execute on function public.create_order(jsonb) to anon, authenticated;
grant execute on function public.store_is_open() to anon, authenticated;

-- ---------- Tiempo real para el panel de pedidos ----------
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders') then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;
