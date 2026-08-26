-- Upgrade an existing database created from the first version of schema.sql.
-- Adds accounts, budgets, per-category icons, updated_at tracking and default seeds.
-- Safe to run once, top to bottom, in the Supabase SQL editor.

create type account_kind as enum ('checking', 'savings', 'credit_card', 'cash', 'investment');

-- The first version overwrote user_id unconditionally, which nulls the column on
-- any server-side insert that supplies it explicitly (the seed below, and the
-- signup trigger). Only fill a NULL; the with-check policies still block forging.
create or replace function set_user_id()
returns trigger as $$
begin
  if new.user_id is null then
    new.user_id = auth.uid();
  end if;
  return new;
end;
$$ language plpgsql security definer;

create or replace function touch_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ---------------------------------------------------------------- accounts

create table accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  kind account_kind not null default 'checking',
  opening_balance numeric(14, 2) not null default 0,
  color text not null default '#2a78d6',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index accounts_user_id_idx on accounts (user_id);
alter table accounts enable row level security;
create policy "Users manage their own accounts" on accounts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create trigger accounts_set_user_id before insert on accounts
  for each row execute function set_user_id();
create trigger accounts_touch before update on accounts
  for each row execute function touch_updated_at();

-- -------------------------------------------------------------- categories

alter table categories add column icon text not null default 'tag';
alter table categories add column archived boolean not null default false;
alter table categories add column updated_at timestamptz not null default now();
alter table categories add constraint categories_user_name_type_key unique (user_id, name, type);

create trigger categories_touch before update on categories
  for each row execute function touch_updated_at();

-- ------------------------------------------------------------ transactions

alter table transactions add column account_id uuid references accounts (id) on delete set null;
alter table transactions add column notes text not null default '';
alter table transactions add column updated_at timestamptz not null default now();

-- The first version allowed a zero amount; a transaction of 0 is never meaningful.
alter table transactions drop constraint if exists transactions_amount_check;
alter table transactions add constraint transactions_amount_check check (amount > 0);

-- Widen amount to match accounts/budgets precision.
alter table transactions alter column amount type numeric(14, 2);

create index transactions_category_idx on transactions (category_id);
create index transactions_account_idx on transactions (account_id);

create trigger transactions_touch before update on transactions
  for each row execute function touch_updated_at();

-- ----------------------------------------------------------------- budgets

create table budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null references categories (id) on delete cascade,
  month date not null,
  amount numeric(14, 2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, month),
  check (date_trunc('month', month) = month)
);

create index budgets_user_month_idx on budgets (user_id, month);
alter table budgets enable row level security;
create policy "Users manage their own budgets" on budgets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create trigger budgets_set_user_id before insert on budgets
  for each row execute function set_user_id();
create trigger budgets_touch before update on budgets
  for each row execute function touch_updated_at();

-- ------------------------------------------------- default category seeding

create or replace function seed_default_categories()
returns trigger as $$
begin
  insert into categories (user_id, name, type, color, icon) values
    (new.id, 'Salário',        'income',  '#1baf7a', 'wallet'),
    (new.id, 'Freelance',      'income',  '#2a78d6', 'briefcase'),
    (new.id, 'Investimentos',  'income',  '#4a3aa7', 'trending-up'),
    (new.id, 'Moradia',        'expense', '#2a78d6', 'home'),
    (new.id, 'Alimentação',    'expense', '#eb6834', 'utensils'),
    (new.id, 'Transporte',     'expense', '#1baf7a', 'car'),
    (new.id, 'Saúde',          'expense', '#eda100', 'heart-pulse'),
    (new.id, 'Lazer',          'expense', '#e87ba4', 'party-popper'),
    (new.id, 'Educação',       'expense', '#008300', 'graduation-cap'),
    (new.id, 'Outros',         'expense', '#4a3aa7', 'tag')
  on conflict (user_id, name, type) do nothing;
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created_seed_categories
  after insert on auth.users
  for each row execute function seed_default_categories();

-- Backfill the seeds for users who already signed up before this migration.
insert into categories (user_id, name, type, color, icon)
select u.id, c.name, c.type, c.color, c.icon
from auth.users u
cross join (values
  ('Salário',       'income'::transaction_type,  '#1baf7a', 'wallet'),
  ('Freelance',     'income'::transaction_type,  '#2a78d6', 'briefcase'),
  ('Investimentos', 'income'::transaction_type,  '#4a3aa7', 'trending-up'),
  ('Moradia',       'expense'::transaction_type, '#2a78d6', 'home'),
  ('Alimentação',   'expense'::transaction_type, '#eb6834', 'utensils'),
  ('Transporte',    'expense'::transaction_type, '#1baf7a', 'car'),
  ('Saúde',         'expense'::transaction_type, '#eda100', 'heart-pulse'),
  ('Lazer',         'expense'::transaction_type, '#e87ba4', 'party-popper'),
  ('Educação',      'expense'::transaction_type, '#008300', 'graduation-cap'),
  ('Outros',        'expense'::transaction_type, '#4a3aa7', 'tag')
) as c(name, type, color, icon)
on conflict (user_id, name, type) do nothing;
