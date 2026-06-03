-- Supabase relational schema for the static lucky wheel game.
-- Run this once in Supabase SQL Editor before deploying the table-split frontend.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.game_settings (
  id smallint primary key default 1 check (id = 1),
  title text not null default '幸运大转盘',
  updated_at timestamptz not null default now()
);

create table if not exists public.game_stats (
  id smallint primary key default 1 check (id = 1),
  total_spins integer not null default 0 check (total_spins >= 0),
  win_count integer not null default 0 check (win_count >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.wheel_prizes (
  id text primary key,
  sort_order integer not null default 0,
  name text not null,
  color text not null,
  weight numeric(10, 3) not null default 1 check (weight > 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.food_rules (
  id text primary key,
  sort_order integer not null default 0,
  max_probability numeric(10, 3) not null default 1 check (max_probability > 0),
  name text not null,
  emoji text not null,
  satiety integer not null default 0,
  color text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.shop_settings (
  id smallint primary key default 1 check (id = 1),
  catalog_version integer not null default 1,
  initial_coins integer not null default 0 check (initial_coins >= 0),
  coin_drop_chance numeric(6, 3) not null default 0 check (coin_drop_chance >= 0 and coin_drop_chance <= 100),
  coin_min integer not null default 0 check (coin_min >= 0),
  coin_max integer not null default 0 check (coin_max >= 0),
  sell_rate numeric(6, 4) not null default 0 check (sell_rate >= 0 and sell_rate <= 1),
  updated_at timestamptz not null default now()
);

create table if not exists public.shop_items (
  id text primary key,
  sort_order integer not null default 0,
  type text not null check (type in ('food', 'decor', 'prop')),
  name text not null,
  emoji text not null,
  price integer not null default 0 check (price >= 0),
  enabled boolean not null default true,
  description text not null default '',
  effect jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.player_wallet (
  id smallint primary key default 1 check (id = 1),
  coins integer not null default 0 check (coins >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_items (
  item_id text primary key,
  qty integer not null default 0 check (qty > 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.pet_state (
  id smallint primary key default 1 check (id = 1),
  name text not null default '小乖',
  satiety numeric(8, 3) not null default 55,
  satiety_updated_at timestamptz not null default now(),
  appearance jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.work_state (
  id smallint primary key default 1 check (id = 1),
  task_id text,
  job_id text,
  duration_id text,
  duration_ms integer,
  started_at timestamptz,
  ends_at timestamptz,
  start_satiety numeric(8, 3),
  reward integer,
  updated_at timestamptz not null default now()
);

create table if not exists public.spin_history (
  id text primary key,
  prize_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.feed_history (
  id text primary key,
  food_name text not null,
  emoji text not null,
  satiety integer not null default 0,
  color text not null,
  source_name text not null default '未知奖品',
  food_chance numeric(10, 3) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.coin_ledger (
  id text primary key,
  type text not null check (type in ('income', 'expense', 'adjust')),
  title text not null,
  note text not null default '',
  amount integer not null,
  balance integer not null check (balance >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.work_history (
  id text primary key,
  job_id text not null,
  job_name text not null,
  emoji text not null,
  duration_label text not null,
  reward integer not null default 0 check (reward >= 0),
  status text not null check (status in ('completed', 'recalled')),
  completed_at timestamptz not null default now()
);

create index if not exists wheel_prizes_sort_order_idx on public.wheel_prizes (sort_order);
create index if not exists food_rules_sort_order_idx on public.food_rules (sort_order);
create index if not exists shop_items_sort_order_idx on public.shop_items (sort_order);
create index if not exists spin_history_created_at_idx on public.spin_history (created_at desc);
create index if not exists feed_history_created_at_idx on public.feed_history (created_at desc);
create index if not exists coin_ledger_created_at_idx on public.coin_ledger (created_at desc);
create index if not exists work_history_completed_at_idx on public.work_history (completed_at desc);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'game_settings',
    'game_stats',
    'wheel_prizes',
    'food_rules',
    'shop_settings',
    'shop_items',
    'player_wallet',
    'inventory_items',
    'pet_state',
    'work_state',
    'spin_history',
    'feed_history',
    'coin_ledger',
    'work_history'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists "anon_select" on public.%I', table_name);
    execute format('drop policy if exists "anon_insert" on public.%I', table_name);
    execute format('drop policy if exists "anon_update" on public.%I', table_name);
    execute format('drop policy if exists "anon_delete" on public.%I', table_name);
    execute format('create policy "anon_select" on public.%I for select to anon using (true)', table_name);
    execute format('create policy "anon_insert" on public.%I for insert to anon with check (true)', table_name);
    execute format('create policy "anon_update" on public.%I for update to anon using (true) with check (true)', table_name);
    execute format('create policy "anon_delete" on public.%I for delete to anon using (true)', table_name);
  end loop;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'game_settings',
    'game_stats',
    'wheel_prizes',
    'food_rules',
    'shop_settings',
    'shop_items',
    'player_wallet',
    'inventory_items',
    'pet_state',
    'work_state'
  ] loop
    execute format('drop trigger if exists set_%s_updated_at on public.%I', table_name, table_name);
    execute format('create trigger set_%s_updated_at before update on public.%I for each row execute function public.set_updated_at()', table_name, table_name);
  end loop;
end;
$$;
