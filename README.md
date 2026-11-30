# Gestão Financeira

Controle de finanças pessoais: receitas, despesas, contas, cartões, empréstimos, categorias e orçamentos mensais, com dashboard de evolução.

**[Ver aplicação ao vivo →](https://gestao-financeira-two-kappa.vercel.app)**

Crie uma conta para explorar — categorias padrão são semeadas automaticamente no primeiro acesso.

## Stack

- **React 19 + TypeScript + Vite**
- **Supabase** — autenticação e Postgres com row-level security
- **Tailwind CSS v4** — design tokens semânticos, tema claro/escuro
- **Recharts** — gráfico de evolução mensal
- **lucide-react** — ícones

## Funcionalidades

| Tela | O que faz |
|---|---|
| **Dashboard** | Receitas, despesas, saldo e taxa de economia do mês; evolução de 6 meses; despesas por categoria; últimas transações; progresso dos orçamentos |
| **Transações** | CRUD completo, filtros por período/tipo/categoria/conta, busca com debounce, paginação e exportação CSV |
| **Lançamentos fixos** | Aluguel, salário, ticket e afins: valor, dia do mês, categoria, conta e período de vigência; lançamento no mês com um clique |
| **Orçamentos** | Teto de gastos por categoria e mês, com barra de progresso e status |
| **Contas** | Contas e cartões com saldo calculado a partir do saldo inicial + lançamentos |
| **Cartões** | Limite e disponível, fatura por ciclo de fechamento com navegação entre competências, compras parceladas e pagamento da fatura |
| **Empréstimos** | Tomados ou concedidos, com juros mensais, Price ou SAC, cronograma completo de parcelas, saldo devedor e lançamento parcela a parcela |
| **Categorias** | Cores e ícones por categoria, separadas entre receita e despesa |

Detalhes: navegação por mês, tema claro/escuro/sistema, atalhos de teclado nativos nos diálogos, toasts de confirmação, skeletons de carregamento e layout responsivo com sidebar retrátil.

## Configuração

1. Crie um projeto em [supabase.com](https://supabase.com).

2. No **SQL Editor**, rode o schema:
   - Projeto novo → [`supabase/schema.sql`](supabase/schema.sql) (já contém tudo)
   - Projeto existente → as migrações em [`supabase/migrations/`](supabase/migrations) que ainda faltarem, em ordem (cartões e empréstimos são a [`004`](supabase/migrations/004_cards_loans.sql))

3. Copie as credenciais para o `.env.local` (em *Project Settings → API*):

   ```bash
   cp .env.example .env.local
   ```

4. Instale e rode:

   ```bash
   npm install
   npm run dev
   ```

Ao criar a primeira conta, um conjunto de categorias padrão é semeado automaticamente por trigger.

## Decisões que valem saber

**Tipos do Supabase precisam ser `type`, nunca `interface`.** O cliente gerado exige index signature implícita; com `interface` toda query resolve silenciosamente para `never`. Ver [`src/types/database.ts`](src/types/database.ts).

**Datas são construídas em horário local.** As colunas são `date` puro — `new Date('2026-01-31')` leria como UTC e voltaria um dia no fuso do Brasil. Ver `parseDateOnly` em [`src/lib/format.ts`](src/lib/format.ts).

**A paleta de gráficos é validada, não escolhida no olho.** Receita/despesa usam verde-água `#1baf7a` e laranja `#eb6834` em vez do verde/vermelho tradicional, que reprova em deuteranopia (ΔE 6.9 contra 9.2 do par adotado). As oito cores de categoria são um conjunto fixo — por isso o seletor de cor é uma paleta e não um color picker livre. Ver [`src/lib/palette.ts`](src/lib/palette.ts).

**Despesas por categoria são barras, não pizza.** O trabalho é comparar magnitudes, e comprimento numa linha de base comum se lê muito melhor que ângulo. Cada barra carrega nome e valor visíveis, então a cor é só reforço.

**`user_id` nunca sai do cliente.** Triggers no banco carimbam o usuário autenticado em cada insert — mas só quando a coluna vem nula. Sobrescrever incondicionalmente quebra qualquer insert feito pelo servidor (a semeadura de categorias no signup roda sem `auth.uid()`). Forjar o id de outro usuário continua bloqueado pelo `with check` das políticas.

**Pagar a fatura não é uma despesa.** A compra no cartão já virou despesa no dia em que aconteceu — lançar o pagamento como uma segunda despesa contaria o mesmo gasto duas vezes. O pagamento é um par de linhas ligadas por `transfer_group` (saída na conta corrente, entrada no cartão) que os totais de receita e despesa ignoram. Os saldos por conta continuam sendo a soma simples dos lançamentos, sem tratamento especial, e um gatilho apaga as duas pernas juntas — meia transferência é pior que nenhuma. O efeito colateral é que o app passa a ter transferências de verdade; hoje só o pagamento de fatura as cria.

**A fatura é derivada, não armazenada.** Uma compra pertence à fatura cujo período a contém: fecha dia 28 significa que 29/07 a 28/08 formam a fatura de agosto, e o vencimento cai no mês seguinte sempre que o dia do vencimento não passa do dia do fechamento. O parcelamento cria N transações, uma por fatura, em vez de uma transação repetida — assim cada mês recebe o gasto que realmente pesa nele e o orçamento da categoria bate com o extrato. A data de cada parcela não é simplesmente "mesmo dia, mês seguinte": uma compra em 31/01 num cartão que fecha dia 28 já entra na fatura de fevereiro, e a segunda parcela em 28/02 cairia na mesma fatura. Quando a data natural sai da janela da fatura de destino, ela é puxada para dentro. Ver `installmentDates` em [`src/lib/creditCard.ts`](src/lib/creditCard.ts).

**Empréstimos são templates, como os lançamentos fixos.** O cronograma sai dos termos (valor, juros, prazo, Price ou SAC) e não fica no banco; lançar uma parcela cria uma transação que carrega `loan_id` + `loan_installment_no` de volta. Um índice único no par garante que lançar duas vezes esbarre no banco em vez de duplicar a despesa, e o número 0 é reservado para o desembolso do principal. Mudar os termos recalcula o plano sem mexer no que já foi lançado.

**A amortização roda em centavos inteiros.** Em ponto flutuante a soma das parcelas erra o total por alguns centavos, e num contrato isso é diferença que o usuário enxerga. Os juros de cada parcela são arredondados para centavo e a última parcela absorve o resíduo, então a soma das amortizações fecha exatamente com o principal. O mesmo vale para o parcelamento no cartão: R$ 100 em 3x é 33,34 + 33,33 + 33,33, com o resto nas primeiras parcelas, como na maquininha. Ver [`src/lib/loans.ts`](src/lib/loans.ts).

**Lançamentos fixos são templates, não transações.** Cadastrar o aluguel não cria nada no extrato; lançar no mês é uma ação explícita. Postagem automática produziria dados errados quando o salário atrasa ou o aluguel muda de valor. Um índice único em `(recurring_id, mês)` garante que "lançar todas" seja seguro de repetir, e o dia 31 cai no último dia dos meses curtos (ver `occurrenceDate`).

## Scripts

```bash
npm run dev      # desenvolvimento
npm run build    # build de produção
npm run preview  # pré-visualiza o build
npm run lint     # oxlint
```

## Próximos passos possíveis

- Transferência avulsa entre contas (a estrutura já existe, mas só o pagamento de fatura a usa)
- Compromissos do mês no dashboard (parcelas de empréstimo e fatura a vencer)
- Antecipar ou renegociar parcelas de um empréstimo
- Importação de extrato (CSV/OFX)
- Metas de economia de longo prazo
