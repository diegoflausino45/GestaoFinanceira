-- Recurring (fixed) monthly entries: rent, salary, transport allowance, etc.
-- A row here is a TEMPLATE, not a transaction. Posting one into a month creates
-- a real transaction that carries recurring_id back to its template.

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

create index recurring_entries_user_idx on recurring_entries (user_id, active);

alter table recurring_entries enable row level security;
create policy "Users manage their own recurring entries" on recurring_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger recurring_entries_set_user_id before insert on recurring_entries
  for each row execute function set_user_id();
create trigger recurring_entries_touch before update on recurring_entries
  for each row execute function touch_updated_at();

-- Posting a template leaves a link, so the app knows a month is already covered.
-- Deleting the template keeps the transaction; it just loses the link.
alter table transactions
  add column recurring_id uuid references recurring_entries (id) on delete set null;

-- One posting per template per month — makes "post all pending" safe to retry.
-- occurred_on must be cast to `timestamp`: with a bare date the call resolves to
-- date_trunc(text, timestamptz), which is STABLE (timezone-dependent) and so
-- cannot be indexed. The timestamp overload is IMMUTABLE.
create unique index transactions_recurring_month_idx
  on transactions (recurring_id, (date_trunc('month', occurred_on::timestamp)))
  where recurring_id is not null;
