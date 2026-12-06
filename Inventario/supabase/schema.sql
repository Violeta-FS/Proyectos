-- Esquema de la app de inventario. Ejecutar en el SQL Editor de Supabase.

create table if not exists productos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  categoria text not null default '',
  costo numeric(12,2) not null default 0,
  precio numeric(12,2) not null default 0,
  stock integer not null default 0,
  stock_min integer not null default 0,
  creado timestamptz not null default now()
);

create table if not exists entradas (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default now(),
  producto_id uuid references productos(id) on delete set null,
  cantidad integer not null check (cantidad > 0),
  costo_unit numeric(12,2) not null,
  nota text not null default ''
);

create table if not exists promociones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null default '',
  producto_id uuid not null references productos(id) on delete cascade,
  tipo text not null check (tipo in ('porcentaje', 'precio', 'nxm')),
  valor numeric(12,2) not null default 0,
  n integer not null default 0,
  m integer not null default 0,
  inicio text not null default '',
  fin text not null default '',
  activa boolean not null default true
);

create table if not exists ventas (
  id uuid primary key default gen_random_uuid(),
  fecha timestamptz not null default now(),
  items jsonb not null,
  subtotal numeric(12,2) not null,
  descuento numeric(12,2) not null,
  total numeric(12,2) not null,
  costo_total numeric(12,2) not null,
  ganancia numeric(12,2) not null,
  metodo_pago text not null,
  cancelada boolean not null default false
);

alter table productos enable row level security;
alter table entradas enable row level security;
alter table promociones enable row level security;
alter table ventas enable row level security;

do $$
declare t text;
begin
  foreach t in array array['productos', 'entradas', 'promociones', 'ventas'] loop
    execute format('drop policy if exists usuarios_autenticados on %I', t);
    execute format('create policy usuarios_autenticados on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Alta de producto con su inventario inicial (cuenta como inversión).
create or replace function crear_producto(
  p_codigo text, p_nombre text, p_categoria text, p_costo numeric, p_precio numeric, p_stock integer, p_stock_min integer
) returns uuid language plpgsql security invoker as $$
declare v_id uuid;
begin
  insert into productos (codigo, nombre, categoria, costo, precio, stock, stock_min)
  values (p_codigo, p_nombre, p_categoria, p_costo, p_precio, greatest(p_stock, 0), p_stock_min)
  returning id into v_id;
  if p_stock > 0 then
    insert into entradas (producto_id, cantidad, costo_unit, nota) values (v_id, p_stock, p_costo, 'Inventario inicial');
  end if;
  return v_id;
end $$;

-- Entrada de mercancía: suma stock y recalcula el costo promedio.
create or replace function registrar_entrada(p_producto uuid, p_cantidad integer, p_costo numeric, p_nota text)
returns void language plpgsql security invoker as $$
begin
  update productos set
    costo = case when greatest(stock, 0) + p_cantidad > 0
      then round((greatest(stock, 0) * costo + p_cantidad * p_costo) / (greatest(stock, 0) + p_cantidad), 2)
      else p_costo end,
    stock = stock + p_cantidad
  where id = p_producto;
  if not found then raise exception 'Producto no encontrado'; end if;
  insert into entradas (producto_id, cantidad, costo_unit, nota) values (p_producto, p_cantidad, p_costo, p_nota);
end $$;

-- Venta: toma el costo actual de cada producto, descuenta stock y guarda la venta en una sola transacción.
-- Sin p_forzar, falla si algún producto no tiene stock suficiente.
drop function if exists registrar_venta(jsonb, text);
create or replace function registrar_venta(p_items jsonb, p_metodo text, p_forzar boolean default false) returns uuid
language plpgsql security invoker as $$
declare
  v_items jsonb := '[]'::jsonb;
  v_item jsonb;
  v_costo numeric;
  v_subtotal numeric := 0;
  v_descuento numeric := 0;
  v_costo_total numeric := 0;
  v_comision numeric := 0;
  v_com numeric;
  v_faltan text[] := '{}';
  v_id uuid;
begin
  for v_item in select * from jsonb_array_elements(p_items) loop
    update productos set stock = stock - (v_item->>'cantidad')::integer
    where id = (v_item->>'productoId')::uuid and (p_forzar or stock >= (v_item->>'cantidad')::integer)
    returning costo into v_costo;
    if not found then
      if exists (select 1 from productos where id = (v_item->>'productoId')::uuid) then
        v_faltan := v_faltan || (v_item->>'nombre');
        continue;
      end if;
      raise exception 'Producto % no encontrado', v_item->>'nombre';
    end if;
    -- Tarjeta: 4% de comisión sobre lo cobrado por el producto.
    v_com := case when p_metodo = 'Tarjeta' then round(((v_item->>'precioUnit')::numeric * (v_item->>'cantidad')::integer
             - (v_item->>'descuento')::numeric) * 0.04, 2) else 0 end;
    v_item := v_item || jsonb_build_object('costoUnit', v_costo, 'comision', v_com);
    v_comision := v_comision + v_com;
    v_items := v_items || jsonb_build_array(v_item);
    v_subtotal := v_subtotal + (v_item->>'precioUnit')::numeric * (v_item->>'cantidad')::integer;
    v_descuento := v_descuento + (v_item->>'descuento')::numeric;
    v_costo_total := v_costo_total + v_costo * (v_item->>'cantidad')::integer;
  end loop;
  if cardinality(v_faltan) > 0 then
    raise exception 'STOCK_INSUFICIENTE: %', array_to_string(v_faltan, ', ');
  end if;
  insert into ventas (items, subtotal, descuento, total, costo_total, ganancia, metodo_pago)
  values (v_items, v_subtotal, v_descuento, v_subtotal - v_descuento, v_costo_total,
          v_subtotal - v_descuento - v_costo_total - v_comision, p_metodo)
  returning id into v_id;
  return v_id;
end $$;

-- Cancelación: regresa el stock con el costo original de la venta.
create or replace function cancelar_venta(p_venta uuid) returns void
language plpgsql security invoker as $$
declare v_item jsonb; v_items jsonb;
begin
  update ventas set cancelada = true where id = p_venta and not cancelada returning items into v_items;
  if not found then return; end if;
  for v_item in select * from jsonb_array_elements(v_items) loop
    update productos set
      costo = round((greatest(stock, 0) * costo + (v_item->>'cantidad')::integer * (v_item->>'costoUnit')::numeric)
                    / (greatest(stock, 0) + (v_item->>'cantidad')::integer), 2),
      stock = stock + (v_item->>'cantidad')::integer
    where id = (v_item->>'productoId')::uuid;
  end loop;
end $$;

-- Restaurar un respaldo JSON: reemplaza todos los datos.
create or replace function restaurar_respaldo(p_datos jsonb) returns void
language plpgsql security invoker as $$
begin
  delete from ventas where true;
  delete from promociones where true;
  delete from entradas where true;
  delete from productos where true;
  insert into productos (id, codigo, nombre, categoria, costo, precio, stock, stock_min)
    select (x->>'id')::uuid, x->>'codigo', x->>'nombre', x->>'categoria', (x->>'costo')::numeric,
           (x->>'precio')::numeric, (x->>'stock')::integer, (x->>'stockMin')::integer
    from jsonb_array_elements(p_datos->'productos') x;
  insert into entradas (id, fecha, producto_id, cantidad, costo_unit, nota)
    select (x->>'id')::uuid, (x->>'fecha')::timestamptz,
           (select id from productos where id = nullif(x->>'productoId', '')::uuid),
           (x->>'cantidad')::integer, (x->>'costoUnit')::numeric, coalesce(x->>'nota', '')
    from jsonb_array_elements(p_datos->'entradas') x;
  insert into promociones (id, nombre, producto_id, tipo, valor, n, m, inicio, fin, activa)
    select (x->>'id')::uuid, coalesce(x->>'nombre', ''), (x->>'productoId')::uuid, x->>'tipo', (x->>'valor')::numeric,
           (x->>'n')::integer, (x->>'m')::integer, x->>'inicio', x->>'fin', (x->>'activa')::boolean
    from jsonb_array_elements(p_datos->'promociones') x
    where exists (select 1 from productos where id = (x->>'productoId')::uuid);
  insert into ventas (id, fecha, items, subtotal, descuento, total, costo_total, ganancia, metodo_pago, cancelada)
    select (x->>'id')::uuid, (x->>'fecha')::timestamptz, x->'items', (x->>'subtotal')::numeric, (x->>'descuento')::numeric,
           (x->>'total')::numeric, (x->>'costoTotal')::numeric, (x->>'ganancia')::numeric,
           coalesce(x->>'metodoPago', ''), (x->>'cancelada')::boolean
    from jsonb_array_elements(p_datos->'ventas') x;
end $$;

-- Todos los datos en un solo JSON: una sola lectura consistente y sin el límite de filas de la API.
create or replace function obtener_datos() returns jsonb
language sql stable security invoker as $$
  select jsonb_build_object(
    'productos', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'codigo', codigo, 'nombre', nombre, 'categoria', categoria, 'costo', costo,
      'precio', precio, 'stock', stock, 'stockMin', stock_min) order by creado) from productos), '[]'::jsonb),
    'entradas', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'fecha', fecha, 'productoId', coalesce(producto_id::text, ''), 'cantidad', cantidad,
      'costoUnit', costo_unit, 'nota', nota) order by fecha) from entradas), '[]'::jsonb),
    'promociones', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'nombre', nombre, 'productoId', producto_id, 'tipo', tipo, 'valor', valor,
      'n', n, 'm', m, 'inicio', inicio, 'fin', fin, 'activa', activa)) from promociones), '[]'::jsonb),
    'ventas', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'fecha', fecha, 'items', items, 'subtotal', subtotal, 'descuento', descuento,
      'total', total, 'costoTotal', costo_total, 'ganancia', ganancia, 'metodoPago', metodo_pago,
      'cancelada', cancelada) order by fecha) from ventas), '[]'::jsonb)
  )
$$;

-- Actualizaciones en tiempo real entre dispositivos.
do $$
declare t text;
begin
  foreach t in array array['productos', 'entradas', 'promociones', 'ventas'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;

-- Permisos: solo usuarios con sesión (los proyectos nuevos de Supabase no los otorgan solos).
grant usage on schema public to authenticated;
grant select, insert, update, delete on productos, entradas, promociones, ventas to authenticated;
grant execute on all functions in schema public to authenticated;
