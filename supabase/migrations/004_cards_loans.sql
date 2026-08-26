-- Cartões de crédito e empréstimos: duas formas de gastar agora e acertar depois.
--
-- CARTÕES. Um cartão já é uma linha de `accounts` com kind = 'credit_card' — o
-- que faltava eram os termos (limite, fechamento, vencimento), a compra dividida
-- em parcelas e o pagamento da fatura.
--
-- O pagamento é a parte delicada: a compra JÁ virou despesa no dia em que foi
-- feita, então lançar o pagamento como uma segunda despesa contaria o gasto duas
-- vezes. Pagar a fatura não é gastar, é mover dinheiro — vira um par de linhas
-- ligadas por `transfer_group` (saída na conta, entrada no cartão) que os totais
-- de receita e despesa ignoram. Os saldos por conta continuam saindo da soma
-- simples dos lançamentos, sem tratamento especial.
--
-- EMPRÉSTIMOS. Um empréstimo é um template, como um lançamento fixo: o cronograma
-- é derivado dos termos, não armazenado. Lançar uma parcela cria uma transação
-- de verdade que carrega loan_id + loan_installment_no de volta para cá.

-- ------------------------------------------------------------------ cartões

alter table accounts
  add column credit_limit numeric(14, 2) not null default 0 check (credit_limit >= 0),
  -- Dias do fechamento e do vencimento da fatura. Só valem para cartões; ficam
  -- nulos nas demais contas e no cartão que ainda não foi configurado.
  add column statement_day smallint check (statement_day between 1 and 31),
  add column due_day smallint check (due_day between 1 and 31);

alter table transactions
  -- As N parcelas de uma compra dividem o mesmo installment_group.
  add column installment_group uuid,
  add column installment_no smallint,
  add column installment_total smallint,
  -- As duas pernas de uma transferência dividem o mesmo transfer_group.
  add column transfer_group uuid;

alter table transactions add constraint transactions_installments_consistent check (
  (installment_group is null and installment_no is null and installment_total is null)
  or (
    installment_group is not null
    and installment_total between 2 and 72
    and installment_no between 1 and installment_total
  )
);

-- Uma parcela por número dentro da compra — repetir o lançamento é seguro.
create unique index transactions_installment_no_idx
  on transactions (installment_group, installment_no)
  where installment_group is not null;

create index transactions_transfer_group_idx
  on transactions (transfer_group)
  where transfer_group is not null;

-- Meia transferência é pior que nenhuma: apagar uma perna apaga a outra. O
-- delete interno dispara o gatilho de novo, mas aí a linha original já saiu e
-- nada mais casa com o grupo, então a recursão para no segundo nível.
-- Sem security definer de propósito: quem apaga a própria linha tem permissão
-- de RLS para apagar a irmã, e nada além disso.
create or replace function delete_transfer_peer()
returns trigger as $$
begin
  if old.transfer_group is not null then
    delete from transactions
     where transfer_group = old.transfer_group
       and id <> old.id;
  end if;
  return old;
end;
$$ language plpgsql;

create trigger transactions_delete_transfer_peer after delete on transactions
  for each row execute function delete_transfer_peer();

-- -------------------------------------------------------------- empréstimos

create type loan_direction as enum ('borrowed', 'lent');
create type amortization_kind as enum ('price', 'sac');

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

create index loans_user_idx on loans (user_id, archived);

alter table loans enable row level security;
create policy "Users manage their own loans" on loans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger loans_set_user_id before insert on loans
  for each row execute function set_user_id();
create trigger loans_touch before update on loans
  for each row execute function touch_updated_at();

alter table transactions
  add column loan_id uuid references loans (id) on delete set null,
  -- 0 é o desembolso (a entrada ou a saída do principal); 1..n são as parcelas.
  add column loan_installment_no smallint check (loan_installment_no >= 0);

-- Um lançamento por parcela — "lançar" duas vezes esbarra no índice em vez de
-- duplicar a despesa.
create unique index transactions_loan_installment_idx
  on transactions (loan_id, loan_installment_no)
  where loan_id is not null;
