-- Caliburn Jeans — estrutura do banco no Supabase.
-- Cole tudo em Supabase → SQL Editor → Run. Pode rodar de novo sem quebrar.

-- ---------- Tabelas ----------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  name        text not null check (length(name) between 1 and 120),
  category    text not null,
  price       numeric(10,2) not null check (price > 0),
  promo_price numeric(10,2) check (promo_price is null or promo_price > 0),
  description text not null default '',
  sizes       text[] not null default '{}',
  colors      text[] not null default '{}',
  stock       int not null default 0 check (stock >= 0),
  images      text[] not null default '{}',
  active      boolean not null default true,
  pinned      boolean not null default false
);

create table if not exists public.settings (
  key   text primary key,
  value jsonb not null
);

-- Quem é administrador. Depois de criar o usuário em Authentication → Users,
-- rode:  insert into public.admins (user_id) values ('<UUID do usuário>');
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- ---------- Regras de acesso (RLS) ----------
alter table public.products enable row level security;
alter table public.settings enable row level security;
alter table public.admins   enable row level security;

drop policy if exists "vitrine lê produtos ativos" on public.products;
create policy "vitrine lê produtos ativos" on public.products
  for select using (active or public.is_admin());

drop policy if exists "admin gerencia produtos" on public.products;
create policy "admin gerencia produtos" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "todos leem configurações" on public.settings;
create policy "todos leem configurações" on public.settings for select using (true);

drop policy if exists "admin altera configurações" on public.settings;
create policy "admin altera configurações" on public.settings
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin vê a si mesmo" on public.admins;
create policy "admin vê a si mesmo" on public.admins for select using (user_id = auth.uid());

-- ---------- Fotos (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produtos', 'produtos', true, 5242880, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;

drop policy if exists "admin envia fotos" on storage.objects;
create policy "admin envia fotos" on storage.objects
  for insert to authenticated with check (bucket_id = 'produtos' and public.is_admin());

drop policy if exists "admin apaga fotos" on storage.objects;
create policy "admin apaga fotos" on storage.objects
  for delete to authenticated using (bucket_id = 'produtos' and public.is_admin());
