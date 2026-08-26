-- Full schema for a fresh Supabase project.
-- Already have the first version applied? Run supabase/migrations/002_accounts_budgets.sql
-- instead — this file recreates everything from scratch.

create type transaction_type as enum ('income', 'expense');
create type account_kind as enum ('checking', 'savings', 'credit_card', 'cash', 'investment');
create type loan_direction as enum ('borrowed', 'lent');
create type amortization_kind as enum ('price', 'sac');

-- Keeps updated_at honest without the client having to remember.
create or replace function touch_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Stamps rows with the authenticated user so the client never sends user_id.
-- Only fills a NULL: server-side inserts (the signup seed below) pass an explicit
-- user_id and run with no auth.uid(), so overwriting unconditionally would null it.
-- Forging another user's id is still blocked by the with-check policies.
create or replace function set_user_id()
returns trigger as $$
begin
  if new.user_id is null then
    new.user_id = auth.uid();
  end if;
  return new;
end;
$$ language plpgsql security definer;

create table accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  kind account_kind not null default 'checking',
  opening_balance numeric(14, 2) not null default 0,
  -- Termos da fatura. Só valem para kind = 'credit_card'; ficam nulos no resto.
  credit_limit numeric(14, 2) not null default 0 check (credit_limit >= 0),
  statement_day smallint check (statement_day between 1 and 31),
  due_day smallint check (due_day between 1 and 31),
  color text not null default '#2a78d6',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  type transaction_type not null,
  color text not null default '#2a78d6',
  icon text not null default 'tag',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name, type)
);

-- A recurring entry is a TEMPLATE for a fixed monthly amount (rent, salary),
-- not a transaction. Posting one into a month creates a real transaction that
-- carries recurring_id back here.
create table recurring_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type transaction_type not null,
  amount numeric(14, 2) not null check (amount > 0),
  description text not null check (char_length(trim(description)) between 1 and 120),
  category_id uuid references categories (id) on delete set null,
  account_id uuid references accounts (id) on delete set null,
  -- 29–31 are allowed and clamped to the last day of shorter months when posted.
  day_of_month smallint not null check (day_of_month between 1 and 31),
  active boolean not null default true,
  start_month date not null default date_trunc('month', current_date)::date,
  end_month date,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Both months are stored as the 1st. Cast to `timestamp` so the comparison
  -- does not depend on the server timezone.
  check (date_trunc('month', start_month::timestamp) = start_month),
  check (
    end_month is null
    or (date_trunc('month', end_month::timestamp) = end_month and end_month >= start_month)
  )
);

-- Um empréstimo é um TEMPLATE, como um lançamento fixo: o cronograma de parcelas
-- é derivado dos termos abaixo, não armazenado. Lançar uma parcela cria uma
-- transação de verdade que carrega loan_id + loan_installment_no de volta.
create table loans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  -- 'borrowed': peguei emprestado, recebo o principal e pago parcelas.
  -- 'lent': emprestei, entrego o principal e recebo parcelas.
  direction loan_direction not null default 'borrowed',
  amortization amortization_kind not null default 'price',
  principal numeric(14, 2) not null check (principal > 0),
  -- Juros ao mês em porcento (1.99 = 1,99% a.m.). Zero é um empréstimo sem juros.
  interest_rate numeric(7, 4) not null default 0 check (interest_rate >= 0 and interest_rate < 100),
  installments smallint not null check (installments between 1 and 480),
  first_due_date date not null,
  -- Conta que recebe o principal e paga as parcelas.
  account_id uuid references accounts (id) on delete set null,
  category_id uuid references categories (id) on delete set null,
  counterparty text not null default '',
  notes text not null default '',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid references categories (id) on delete set null,
  account_id uuid references accounts (id) on delete set null,
  recurring_id uuid references recurring_entries (id) on delete set null,
  loan_id uuid references loans (id) on delete set null,
  -- 0 é o desembolso do principal; 1..n são as parcelas.
  loan_installment_no smallint check (loan_installment_no >= 0),
  type transaction_type not null,
  amount numeric(14, 2) not null check (amount > 0),
  description text not null default '',
  notes text not null default '',
  occurred_on date not null default current_date,
  -- As N parcelas de uma compra no cartão dividem o mesmo installment_group.
  installment_group uuid,
  installment_no smallint,
  installment_total smallint,
  -- As duas pernas de uma transferência dividem o mesmo transfer_group. Pagar a
  -- fatura não é gastar de novo — a compra já virou despesa no dia em que foi
  -- feita —, então o par fica de fora dos totais de receita e despesa.
  transfer_group uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (installment_group is null and installment_no is null and installment_total is null)
    or (
      installment_group is not null
      and installment_total between 2 and 72
      and installment_no between 1 and installment_total
    )
  )
);

-- One budget per category per month; month is always stored as the 1st.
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

create index transactions_user_occurred_on_idx on transactions (user_id, occurred_on desc);
create index transactions_category_idx on transactions (category_id);
create index transactions_account_idx on transactions (account_id);
create index categories_user_id_idx on categories (user_id);
create index accounts_user_id_idx on accounts (user_id);
create index budgets_user_month_idx on budgets (user_id, month);
create index recurring_entries_user_idx on recurring_entries (user_id, active);
create index loans_user_idx on loans (user_id, archived);
create index transactions_transfer_group_idx on transactions (transfer_group)
  where transfer_group is not null;

-- One posting per template per month — makes "post all pending" safe to retry.
-- occurred_on must be cast to `timestamp`: with a bare date the call resolves to
-- date_trunc(text, timestamptz), which is STABLE (timezone-dependent) and so
-- cannot be indexed. The timestamp overload is IMMUTABLE.
create unique index transactions_recurring_month_idx
  on transactions (recurring_id, (date_trunc('month', occurred_on::timestamp)))
  where recurring_id is not null;

-- Uma parcela por número dentro da compra, e um lançamento por parcela do
-- empréstimo: repetir a ação esbarra no índice em vez de duplicar a despesa.
create unique index transactions_installment_no_idx
  on transactions (installment_group, installment_no)
  where installment_group is not null;

create unique index transactions_loan_installment_idx
  on transactions (loan_id, loan_installment_no)
  where loan_id is not null;

alter table accounts enable row level security;
alter table categories enable row level security;
alter table transactions enable row level security;
alter table budgets enable row level security;
alter table recurring_entries enable row level security;
alter table loans enable row level security;

create policy "Users manage their own accounts" on accounts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own categories" on categories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own transactions" on transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own budgets" on budgets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own recurring entries" on recurring_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own loans" on loans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger accounts_set_user_id before insert on accounts
  for each row execute function set_user_id();
create trigger categories_set_user_id before insert on categories
  for each row execute function set_user_id();
create trigger transactions_set_user_id before insert on transactions
  for each row execute function set_user_id();
create trigger budgets_set_user_id before insert on budgets
  for each row execute function set_user_id();
create trigger recurring_entries_set_user_id before insert on recurring_entries
  for each row execute function set_user_id();
create trigger loans_set_user_id before insert on loans
  for each row execute function set_user_id();

create trigger accounts_touch before update on accounts
  for each row execute function touch_updated_at();
create trigger categories_touch before update on categories
  for each row execute function touch_updated_at();
create trigger transactions_touch before update on transactions
  for each row execute function touch_updated_at();
create trigger budgets_touch before update on budgets
  for each row execute function touch_updated_at();
create trigger recurring_entries_touch before update on recurring_entries
  for each row execute function touch_updated_at();
create trigger loans_touch before update on loans
  for each row execute function touch_updated_at();

-- Meia transferência é pior que nenhuma: apagar uma perna apaga a outra. O
-- delete interno dispara o gatilho de novo, mas aí a linha original já saiu e
-- nada mais casa com o grupo, então a recursão para no segundo nível.
-- Sem security definer de propósito: quem apaga a própria linha já tem
-- permissão de RLS para apagar a irmã, e nada além disso.
create or replace function delete_transfer_peer()
returns trigger as $
begin
  if old.transfer_group is not null then
    delete from transactions
     where transfer_group = old.transfer_group
       and id <> old.id;
  end if;
  return old;
end;
$ language plpgsql;

create trigger transactions_delete_transfer_peer after delete on transactions
  for each row execute function delete_transfer_peer();

-- Seeds a starter set of categories the first time a user signs up.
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
    (new.id, 'Outros',         'expense', '#4a3aa7', 'tag');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created_seed_categories
  after insert on auth.users
  for each row execute function seed_default_categories();
