-- DUO STORE — schema, security and order logic
-- Customers never read or write tables directly except visible products / settings / zones.
-- Orders are created only through place_order(), which re-prices everything from the database.

create type public.product_category as enum ('perfumes', 'watches', 'wallets', 'rings');
create type public.order_status as enum ('new', 'confirming', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled');

-- ───────────── Admins ─────────────
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ───────────── Products ─────────────
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  category public.product_category not null,
  badge text check (badge is null or char_length(badge) <= 30),
  short_description text,
  description text,
  price numeric(10, 2) not null check (price >= 0),
  compare_at_price numeric(10, 2),
  stock integer not null default 0 check (stock >= 0),
  is_available boolean not null default true,
  is_visible boolean not null default true,
  is_featured boolean not null default false,
  featured_rank integer not null default 0,
  images text[] not null default '{}',
  specs jsonb not null default '[]'::jsonb check (jsonb_typeof(specs) = 'array'),
  option_label text,
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint compare_price_above_price check (compare_at_price is null or compare_at_price > price)
);
create index products_category_idx on public.products (category, created_at desc);
create index products_featured_idx on public.products (featured_rank) where is_featured;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

alter table public.products enable row level security;
create policy "products: public reads visible" on public.products
  for select to anon, authenticated using (is_visible or public.is_admin());
create policy "products: admin inserts" on public.products
  for insert to authenticated with check (public.is_admin());
create policy "products: admin updates" on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "products: admin deletes" on public.products
  for delete to authenticated using (public.is_admin());

-- ───────────── Store settings (single row) ─────────────
create table public.store_settings (
  id smallint primary key default 1 check (id = 1),
  store_name text not null default 'DUO STORE',
  logo_url text,
  hero_title text,
  hero_subtitle text,
  hero_image_url text,
  category_images jsonb not null default '{}'::jsonb,
  whatsapp text,
  phone text,
  email text,
  address text,
  instagram_url text,
  facebook_url text,
  tiktok_url text,
  shipping_note text,
  hide_out_of_stock boolean not null default false,
  payment_methods jsonb not null default '[]'::jsonb check (jsonb_typeof(payment_methods) = 'array'),
  about_text text,
  shipping_text text,
  returns_text text,
  privacy_text text,
  ring_size_guide text,
  updated_at timestamptz not null default now()
);
create trigger store_settings_touch before update on public.store_settings
  for each row execute function public.touch_updated_at();

alter table public.store_settings enable row level security;
create policy "settings: public reads" on public.store_settings
  for select to anon, authenticated using (true);
create policy "settings: admin updates" on public.store_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ───────────── Shipping zones ─────────────
create table public.shipping_zones (
  id serial primary key,
  name text not null unique,
  fee numeric(10, 2) check (fee is null or fee >= 0), -- null = يُحدد عند تأكيد الطلب
  is_active boolean not null default true,
  sort_order integer not null default 0
);
alter table public.shipping_zones enable row level security;
create policy "zones: public reads active" on public.shipping_zones
  for select to anon, authenticated using (is_active or public.is_admin());
create policy "zones: admin inserts" on public.shipping_zones
  for insert to authenticated with check (public.is_admin());
create policy "zones: admin updates" on public.shipping_zones
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "zones: admin deletes" on public.shipping_zones
  for delete to authenticated using (public.is_admin());

-- ───────────── Orders ─────────────
create sequence public.order_number_seq start 1001;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('DUO-' || nextval('public.order_number_seq')),
  status public.order_status not null default 'new',
  customer_name text not null,
  phone text not null,
  zone_id integer references public.shipping_zones (id) on delete set null,
  governorate text not null,
  city text not null,
  address text not null,
  landmark text,
  notes text,
  payment_method text not null,
  payment_method_label text not null,
  subtotal numeric(10, 2) not null,
  shipping_fee numeric(10, 2),
  total numeric(10, 2) not null,
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_created_idx on public.orders (created_at desc);
create index orders_phone_idx on public.orders (phone);
create index orders_status_idx on public.orders (status);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  option_label text,
  option_value text,
  unit_price numeric(10, 2) not null,
  quantity integer not null check (quantity > 0),
  line_total numeric(10, 2) not null,
  image text
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
create policy "orders: admin reads" on public.orders
  for select to authenticated using (public.is_admin());
create policy "orders: admin updates" on public.orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "orders: admin deletes" on public.orders
  for delete to authenticated using (public.is_admin());
create policy "order items: admin reads" on public.order_items
  for select to authenticated using (public.is_admin());

-- Cancelling an order puts its items back in stock; un-cancelling takes them out again.
create or replace function public.orders_on_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    update public.products p
       set stock = p.stock + i.qty
      from (select product_id, sum(quantity) as qty
              from public.order_items
             where order_id = new.id and product_id is not null
             group by product_id) i
     where p.id = i.product_id;
  elsif old.status = 'cancelled' and new.status <> 'cancelled' then
    update public.products p
       set stock = greatest(0, p.stock - i.qty)
      from (select product_id, sum(quantity) as qty
              from public.order_items
             where order_id = new.id and product_id is not null
             group by product_id) i
     where p.id = i.product_id;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger orders_update before update on public.orders
  for each row execute function public.orders_on_update();

-- ───────────── Checkout ─────────────
create or replace function public.place_order(p_customer jsonb, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name     text := btrim(coalesce(p_customer ->> 'name', ''));
  v_phone    text := regexp_replace(
                       translate(coalesce(p_customer ->> 'phone', ''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'),
                       '[^0-9]', '', 'g');
  v_city     text := btrim(coalesce(p_customer ->> 'city', ''));
  v_address  text := btrim(coalesce(p_customer ->> 'address', ''));
  v_landmark text := nullif(btrim(coalesce(p_customer ->> 'landmark', '')), '');
  v_notes    text := nullif(btrim(coalesce(p_customer ->> 'notes', '')), '');
  v_payment  text := coalesce(p_customer ->> 'payment_method', '');
  v_zone     public.shipping_zones%rowtype;
  v_methods  jsonb;
  v_method   jsonb;
  v_item     jsonb;
  v_product  public.products%rowtype;
  v_qty      integer;
  v_option   text;
  v_opt      jsonb;
  v_price    numeric(10, 2);
  v_subtotal numeric(10, 2) := 0;
  v_lines    jsonb := '[]'::jsonb;
  v_order    public.orders%rowtype;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'invalid_name';
  end if;
  if v_phone ~ '^20' and char_length(v_phone) = 12 then
    v_phone := '0' || substr(v_phone, 3);
  end if;
  if v_phone !~ '^01[0125][0-9]{8}$' then
    raise exception 'invalid_phone';
  end if;
  if char_length(v_city) < 2 or char_length(v_city) > 100 then
    raise exception 'invalid_city';
  end if;
  if char_length(v_address) < 5 or char_length(v_address) > 500 then
    raise exception 'invalid_address';
  end if;
  if char_length(coalesce(v_landmark, '')) > 200 or char_length(coalesce(v_notes, '')) > 1000 then
    raise exception 'invalid_notes';
  end if;

  select * into v_zone
    from public.shipping_zones
   where is_active
     and id = case when p_customer ->> 'zone_id' ~ '^[0-9]{1,9}$' then (p_customer ->> 'zone_id')::integer end;
  if not found then
    raise exception 'invalid_zone';
  end if;

  select payment_methods into v_methods from public.store_settings where id = 1;
  select m into v_method
    from jsonb_array_elements(coalesce(v_methods, '[]'::jsonb)) m
   where m ->> 'id' = v_payment and coalesce((m ->> 'enabled')::boolean, false)
   limit 1;
  if v_method is null then
    raise exception 'invalid_payment';
  end if;

  if (select count(*) from public.orders where phone = v_phone and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too_many_orders';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_cart';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'too_many_items';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := case when v_item ->> 'quantity' ~ '^[0-9]{1,3}$' then (v_item ->> 'quantity')::integer else 0 end;
    if v_qty < 1 or v_qty > 50 then
      raise exception 'invalid_quantity';
    end if;

    select * into v_product
      from public.products
     where id = case when v_item ->> 'product_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                     then (v_item ->> 'product_id')::uuid end
       for update;
    if not found or not v_product.is_visible then
      raise exception 'product_unavailable' using detail = coalesce(v_item ->> 'name', '');
    end if;
    if not v_product.is_available or v_product.stock < v_qty then
      raise exception 'out_of_stock' using detail = v_product.name;
    end if;

    v_option := nullif(btrim(coalesce(v_item ->> 'option', '')), '');
    v_price := v_product.price;
    if jsonb_array_length(v_product.options) > 0 then
      select o into v_opt
        from jsonb_array_elements(v_product.options) o
       where o ->> 'value' = v_option
       limit 1;
      if v_opt is null then
        raise exception 'invalid_option' using detail = v_product.name;
      end if;
      if coalesce(v_opt ->> 'price', '') ~ '^[0-9]+(\.[0-9]+)?$' then
        v_price := (v_opt ->> 'price')::numeric;
      end if;
    else
      v_option := null;
    end if;

    update public.products set stock = stock - v_qty where id = v_product.id;

    v_subtotal := v_subtotal + v_price * v_qty;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id,
      'product_name', v_product.name,
      'option_label', case when v_option is null then null else v_product.option_label end,
      'option_value', v_option,
      'unit_price', v_price,
      'quantity', v_qty,
      'line_total', v_price * v_qty,
      'image', v_product.images[1]
    ));
  end loop;

  insert into public.orders (
    customer_name, phone, zone_id, governorate, city, address, landmark, notes,
    payment_method, payment_method_label, subtotal, shipping_fee, total
  ) values (
    v_name, v_phone, v_zone.id, v_zone.name, v_city, v_address, v_landmark, v_notes,
    v_payment, v_method ->> 'name', v_subtotal, v_zone.fee, v_subtotal + coalesce(v_zone.fee, 0)
  )
  returning * into v_order;

  insert into public.order_items (order_id, product_id, product_name, option_label, option_value, unit_price, quantity, line_total, image)
  select v_order.id,
         (l ->> 'product_id')::uuid,
         l ->> 'product_name',
         l ->> 'option_label',
         l ->> 'option_value',
         (l ->> 'unit_price')::numeric,
         (l ->> 'quantity')::integer,
         (l ->> 'line_total')::numeric,
         l ->> 'image'
    from jsonb_array_elements(v_lines) l;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'created_at', v_order.created_at,
    'customer_name', v_order.customer_name,
    'phone', v_order.phone,
    'governorate', v_order.governorate,
    'city', v_order.city,
    'address', v_order.address,
    'payment_method', v_order.payment_method_label,
    'payment_instructions', v_method ->> 'instructions',
    'subtotal', v_order.subtotal,
    'shipping_fee', v_order.shipping_fee,
    'total', v_order.total,
    'items', v_lines
  );
end;
$$;

revoke execute on function public.place_order(jsonb, jsonb) from public;
grant execute on function public.place_order(jsonb, jsonb) to anon, authenticated;

-- ───────────── Admin dashboard ─────────────
create or replace function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;

  return jsonb_build_object(
    'available_products', (select count(*) from public.products where is_visible and is_available and stock > 0),
    'total_products', (select count(*) from public.products),
    'total_sales', (select coalesce(sum(total), 0) from public.orders where status <> 'cancelled'),
    'total_orders', (select count(*) from public.orders),
    'customers', (select count(distinct phone) from public.orders),
    'status_counts', (
      select coalesce(jsonb_object_agg(status, c), '{}'::jsonb)
        from (select status, count(*) as c from public.orders group by status) s
    ),
    'sales_7d', (
      select jsonb_agg(jsonb_build_object('day', d::date, 'total', coalesce(t.total, 0)) order by d)
        from generate_series(v_today - 6, v_today, interval '1 day') d
        left join (
          select (created_at at time zone 'Africa/Cairo')::date as day, sum(total) as total
            from public.orders
           where status <> 'cancelled' and created_at >= now() - interval '8 days'
           group by 1
        ) t on t.day = d::date
    ),
    'top_products', (
      select coalesce(jsonb_agg(x), '[]'::jsonb)
        from (
          select oi.product_id,
                 max(oi.product_name) as name,
                 sum(oi.quantity) as qty,
                 max(p.price) as price,
                 max(p.category::text) as category,
                 (array_agg(coalesce(p.images[1], oi.image)))[1] as image
            from public.order_items oi
            join public.orders o on o.id = oi.order_id and o.status <> 'cancelled'
            left join public.products p on p.id = oi.product_id
           group by oi.product_id
           order by sum(oi.quantity) desc
           limit 4
        ) x
    ),
    'stock_by_category', (
      select coalesce(jsonb_agg(jsonb_build_object('category', category, 'in_stock', in_stock, 'total', total)), '[]'::jsonb)
        from (
          select category,
                 count(*) filter (where is_available and stock > 0) as in_stock,
                 count(*) as total
            from public.products
           group by category
        ) s
    ),
    'recent_orders', (
      select coalesce(jsonb_agg(r), '[]'::jsonb)
        from (
          select id, order_number, customer_name, total, status, created_at
            from public.orders
           order by created_at desc
           limit 5
        ) r
    )
  );
end;
$$;

create or replace function public.admin_order_counts()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  return (
    select coalesce(jsonb_object_agg(status, c), '{}'::jsonb)
      from (select status, count(*) as c from public.orders group by status) s
  );
end;
$$;

-- ───────────── Image storage ─────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "media: admin reads" on storage.objects
  for select to authenticated using (bucket_id = 'media' and public.is_admin());
create policy "media: admin uploads" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
create policy "media: admin updates" on storage.objects
  for update to authenticated using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());
create policy "media: admin deletes" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_admin());
