-- =============================================================================
-- NUTRIEVOLUTION — Esquema completo de Supabase (PostgreSQL + RLS + Storage)
-- =============================================================================
-- Ejecutar en el SQL Editor de Supabase (proyecto nuevo).
-- Todas las tablas tienen Row Level Security (RLS) estricto por auth.uid().

-- Extensiones necesarias
create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. FUNCIÓN UTILITARIA PARA updated_at
-- =============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- 2. TABLA: profiles (perfil metabólico y metas del usuario)
-- =============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  sex text check (sex in ('male', 'female', 'other')) default 'male',
  age integer check (age between 14 and 110),
  height_cm numeric(5, 1) check (height_cm between 100 and 240),
  weight_kg numeric(5, 2) check (weight_kg between 25 and 300),
  body_fat_pct numeric(4, 2) check (body_fat_pct between 3 and 70),
  activity_level text check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'athlete')) default 'moderate',
  goal text check (goal in ('cut', 'maintain', 'bulk')) default 'maintain',
  target_kcal integer not null default 2100 check (target_kcal between 800 and 8000),
  target_protein_g integer not null default 150 check (target_protein_g between 20 and 500),
  target_carbs_g integer not null default 210 check (target_carbs_g between 0 and 1000),
  target_fat_g integer not null default 70 check (target_fat_g between 15 and 300),
  target_water_ml integer not null default 2500 check (target_water_ml between 500 and 10000),
  auto_calc_by_weight boolean not null default true,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 3. TABLA: daily_logs (registro diario de peso, % grasa y agua)
-- =============================================================================
create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  weight_kg numeric(5, 2) check (weight_kg is null or weight_kg between 25 and 300),
  body_fat_pct numeric(4, 2) check (body_fat_pct is null or body_fat_pct between 3 and 70),
  water_ml integer not null default 0 check (water_ml between 0 and 15000),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);

create index if not exists idx_daily_logs_user_date
  on public.daily_logs (user_id, log_date desc);

drop trigger if exists trg_daily_logs_updated_at on public.daily_logs;
create trigger trg_daily_logs_updated_at
  before update on public.daily_logs
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 4. TABLA: meals (alimentos y platos consumidos en el diario)
-- =============================================================================
create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  daily_log_id uuid references public.daily_logs(id) on delete cascade,
  log_date date not null,
  meal_type text not null check (meal_type in ('desayuno', 'almuerzo', 'cena', 'tentempie')),
  food_name text not null,
  brand text,
  barcode text,
  source text not null default 'local' check (source in ('local', 'openfoodfacts', 'ai', 'recipe', 'manual')),
  grams numeric(7, 2) not null check (grams > 0),
  units numeric(6, 2),
  unit_label text,
  kcal numeric(7, 2) not null check (kcal >= 0),
  protein_g numeric(6, 2) not null check (protein_g >= 0),
  carbs_g numeric(6, 2) not null check (carbs_g >= 0),
  fat_g numeric(6, 2) not null check (fat_g >= 0),
  fiber_g numeric(6, 2),
  kcal_100g numeric(7, 2),
  protein_100g numeric(6, 2),
  carbs_100g numeric(6, 2),
  fat_100g numeric(6, 2),
  photo_path text,
  ai_breakdown jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_meals_user_date
  on public.meals (user_id, log_date desc);

create index if not exists idx_meals_daily_log
  on public.meals (daily_log_id);

-- =============================================================================
-- 5. TABLA: progress_photos (fotos corporales en bucket privado)
-- =============================================================================
create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  storage_path text not null,
  weight_kg numeric(5, 2),
  body_fat_pct numeric(4, 2),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_progress_photos_user_date
  on public.progress_photos (user_id, log_date desc);

-- =============================================================================
-- 6. TABLA: saved_recipes (favoritos y recetas personalizadas del usuario)
-- =============================================================================
create table if not exists public.saved_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'Favoritos',
  is_favorite boolean not null default true,
  ingredients jsonb not null default '[]'::jsonb,
  total_grams numeric(7, 2),
  serving_label text not null default '1 ración (100g)',
  serving_grams numeric(7, 2) not null default 100,
  kcal_100g numeric(7, 2) not null check (kcal_100g >= 0),
  protein_100g numeric(6, 2) not null check (protein_100g >= 0),
  carbs_100g numeric(6, 2) not null check (carbs_100g >= 0),
  fat_100g numeric(6, 2) not null check (fat_100g >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_recipes_user
  on public.saved_recipes (user_id, is_favorite);

drop trigger if exists trg_saved_recipes_updated_at on public.saved_recipes;
create trigger trg_saved_recipes_updated_at
  before update on public.saved_recipes
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 7. TABLA: subscriptions (estado PRO sincronizado por Stripe / Google Play)
-- =============================================================================
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro_monthly', 'pro_yearly')),
  status text not null default 'inactive' check (status in ('inactive', 'trialing', 'active', 'past_due', 'canceled')),
  provider text check (provider in ('stripe', 'google_play', 'manual')),
  provider_customer_id text,
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subscriptions_provider_sub
  on public.subscriptions (provider_subscription_id);

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 8. TABLA: ai_usage (auditoría y cuota mensual de IA: 5/mes en Gratis)
-- =============================================================================
create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_month text not null, -- Formato YYYY-MM (ej: '2026-11')
  action_type text not null check (action_type in ('analyze_dish', 'story_quote', 'weekly_coach', 'label_scan')),
  model_used text not null,
  tokens_used integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_user_month
  on public.ai_usage (user_id, usage_month);

-- =============================================================================
-- 9. TRIGGER AUTOMÁTICO AL REGISTRARSE UN USUARIO EN auth.users
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, plan, status)
  values (new.id, 'free', 'inactive')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 10. ROW LEVEL SECURITY (RLS) ESTRICTO POR auth.uid()
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.daily_logs enable row level security;
alter table public.meals enable row level security;
alter table public.progress_photos enable row level security;
alter table public.saved_recipes enable row level security;
alter table public.subscriptions enable row level security;
alter table public.ai_usage enable row level security;

-- profiles
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- daily_logs
create policy "daily_logs_all_own" on public.daily_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- meals
create policy "meals_all_own" on public.meals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- progress_photos
create policy "progress_photos_all_own" on public.progress_photos
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- saved_recipes
create policy "saved_recipes_all_own" on public.saved_recipes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- subscriptions: solo lectura para el usuario; escritura reservada a service_role (webhooks)
create policy "subscriptions_select_own" on public.subscriptions
  for select using (auth.uid() = user_id);

-- ai_usage: solo lectura para el usuario; inserción reservada a service_role (API servidor)
create policy "ai_usage_select_own" on public.ai_usage
  for select using (auth.uid() = user_id);

-- =============================================================================
-- 11. STORAGE: BUCKET PRIVADO 'progress-photos'
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'progress-photos',
  'progress-photos',
  false,
  5242880, -- 5 MB máx. por foto
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Cada usuario solo puede acceder a archivos dentro de su carpeta `<user_id>/...`
create policy "progress_photos_storage_select_own"
  on storage.objects for select
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "progress_photos_storage_insert_own"
  on storage.objects for insert
  with check (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "progress_photos_storage_update_own"
  on storage.objects for update
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "progress_photos_storage_delete_own"
  on storage.objects for delete
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
