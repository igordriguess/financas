import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Calendar1, CalendarClock, CalendarRange, Check, CreditCard, Gift, Info, PiggyBank, Receipt, TrendingUp, Wallet } from 'lucide-react';
import { useStore } from '../store/useStore';
import { benefitBalance, billLines, creditUsage, dailyAllowance, forecast, futureInstallments, monthSummary, openingBalance, reserveBalance } from '../domain/finance';
import { PAYMENT_LABEL, PERSON_LABEL } from '../domain/types';
import { brl } from '../lib/money';
import { useGreeting } from '../lib/greeting';
import { addMonths, currentMonth, fmtDate, monthLabel } from '../lib/months';
import { Button, Card, EmptyState, ListRow, Money, MonthSwitcher, Progress, SectionTitle, cx } from '../components/ui';
import { CategoryIcon } from '../components/icons';
import { PersonTag, WithOwner } from '../components/people';

export function DashboardPage() {
  const data = useStore((s) => s.data);
  const month = useStore((s) => s.month);
  const me = useStore((s) => s.me);
  const greeting = useGreeting();
  const openExpense = useStore((s) => s.openExpense);
  const setBillPaid = useStore((s) => s.setBillPaid);
  const nav = useNavigate();

  const s = useMemo(() => monthSummary(data, month), [data, month]);
  const bills = useMemo(() => billLines(data, month).filter((b) => !b.paid), [data, month]);
  const next = useMemo(() => forecast(data, addMonths(month, 1)), [data, month]);
  const future = useMemo(() => futureInstallments(data, month), [data, month]);
  const benefits = data.cards.filter((c) => c.kind === 'benefit' && !c.deletedAt).map((c) => ({ card: c, balance: benefitBalance(data, c.id) }));
  const credits = data.cards.filter((c) => c.kind === 'credit' && !c.deletedAt && c.active).map((c) => ({ card: c, ...creditUsage(data, c) }));
  const creditAvailable = credits.reduce((a, c) => a + Math.max(0, c.available), 0);
  const creditLimit = credits.reduce((a, c) => a + c.limit, 0);
  const benefitTotal = benefits.reduce((a, b) => a + b.balance, 0);
  const reserve = reserveBalance(data);
  const recent = useMemo(() => [...data.expenses].sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date))).slice(0, 6), [data.expenses]);
  const catById = useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);
  const cardById = useMemo(() => new Map(data.cards.map((c) => [c.id, c])), [data.cards]);
  const isCurrent = month === currentMonth();
  /** Sobra dos meses anteriores que continua na conta. */
  const opening = useMemo(() => (isCurrent ? openingBalance(data, month) : 0), [data, month, isCurrent]);
  /** No mês atual o saldo principal é o real (sobra anterior + recebido − pago); nos demais, o saldo do mês. */
  const mainBalance = isCurrent ? opening + s.actualBalance : s.balance;
  const projected = opening + s.balance;
  const toPay = s.fixedPending + s.creditPending;
  const nextMonthFloor = useStore((st) => st.nextMonthFloorCents);
  const daily = dailyAllowance(projected, next.projectedBalance, nextMonthFloor);
  const dailyTotal = daily.debitPerDay + daily.creditPerDay;
  const weeklyTotal = daily.debitPerWeek + daily.creditPerWeek;
  const [period, setPeriod] = useState<'day' | 'week'>('day');
  const isDay = period === 'day';
  const tone = s.committedPct >= 100 ? 'red' : s.committedPct >= 85 ? 'amber' : 'green';

  return (
    <div className="animate-fade-in">
      {/* 2.1 Resumo financeiro — topo azul, no estilo de app nativo */}
      <section className="-mx-4 rounded-b-[32px] bg-gradient-to-b from-brand-500 to-brand-600 px-4 pb-5 pt-[max(18px,env(safe-area-inset-top))] text-white shadow-hero md:mx-0 md:mt-8 md:rounded-[32px] md:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/20 text-lg font-bold ring-1 ring-white/30" aria-hidden>
            {(me.displayName || PERSON_LABEL[me.person]).charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-[13px] text-white/75">{greeting},</p>
            <h1 className="break-words text-[20px] font-bold leading-tight tracking-tight">{me.displayName || PERSON_LABEL[me.person]}</h1>
          </div>
        </div>

        <MonthSwitcher onBrand className="mt-4" />

        <div className="mt-5 flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-white/80">{isCurrent ? 'Saldo atual' : `Saldo do mês · ${monthLabel(month)}`}</span>
          {!isCurrent && s.incomeHasProjection && <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold">receita prevista</span>}
        </div>
        <p className={cx('mt-0.5 break-words text-[40px] font-bold leading-tight tracking-tight tabular-nums', mainBalance < 0 && 'text-red-200')}>{brl(mainBalance)}</p>

        {isCurrent && (
          <div className="mt-3 rounded-2xl bg-white/[0.13] p-3 ring-1 ring-white/15">
            <span className="flex items-center gap-1.5 text-[12px] font-medium text-white/80">
              <CalendarClock size={14} /> Previsto após receber e pagar as contas
            </span>
            <span className={cx('mt-0.5 block break-words text-[22px] font-bold tabular-nums', projected < 0 && 'text-red-200')}>{brl(projected)}</span>
            {(s.incomePending > 0 || toPay > 0) && (
              <div className="mt-2 space-y-1 text-[12px] text-white/85">
                {s.incomePending > 0 && (
                  <Link to="/receitas" className="flex justify-between gap-3">
                    <span>Falta receber</span>
                    <span className="font-semibold tabular-nums">{brl(s.incomePending)}</span>
                  </Link>
                )}
                {toPay > 0 && (
                  <Link to="/contas" className="flex justify-between gap-3">
                    <span>Falta pagar (contas e faturas)</span>
                    <span className="font-semibold tabular-nums">{brl(toPay)}</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        <div className="mt-3">
          <div className="mb-1.5 flex justify-between text-[12px] font-medium text-white/85">
            <span>Renda comprometida em:</span>
            <span>{s.income > 0 ? `${s.committedPct}%` : '—'}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/20">
            <div
              className={cx('h-full rounded-full transition-all duration-700', tone === 'red' ? 'bg-red-300' : tone === 'amber' ? 'bg-amber-300' : 'bg-emerald-300')}
              style={{ width: `${Math.min(100, s.committedPct)}%` }}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Link to="/receitas" className="min-w-0 rounded-2xl bg-white/[0.13] p-3 ring-1 ring-white/15 press:bg-white/20">
            <span className="flex items-center gap-1 text-[12px] font-medium text-white/80">
              <ArrowUpRight size={14} className="text-emerald-300" /> Receitas
            </span>
            <span className="mt-0.5 block break-words text-[17px] font-bold tabular-nums">{brl(s.income)}</span>
          </Link>
          <Link to="/relatorios" className="min-w-0 rounded-2xl bg-white/[0.13] p-3 ring-1 ring-white/15 press:bg-white/20">
            <span className="flex items-center gap-1 text-[12px] font-medium text-white/80">
              <ArrowDownRight size={14} className="text-red-300" /> Despesas
            </span>
            <span className="mt-0.5 block break-words text-[17px] font-bold tabular-nums">{brl(s.outflows)}</span>
          </Link>
        </div>
      </section>

      <Card className="mt-5 overflow-hidden">
        {isCurrent && (
          <div className="border-b border-slate-100 p-5 dark:border-ink-700">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[15px] font-semibold text-slate-900 dark:text-white">Pode gastar</span>
              <div role="tablist" aria-label="Período" className="flex shrink-0 rounded-[10px] bg-slate-100 p-0.5 dark:bg-ink-900">
                {(['day', 'week'] as const).map((p) => {
                  const Icon = p === 'day' ? Calendar1 : CalendarRange;
                  const label = p === 'day' ? 'Por dia' : daily.days < 7 ? 'Total até o pagamento' : 'Por semana';
                  return (
                    <button
                      key={p}
                      role="tab"
                      aria-selected={period === p}
                      aria-label={label}
                      title={label}
                      onClick={() => setPeriod(p)}
                      className={cx(
                        'flex h-8 w-11 items-center justify-center rounded-lg transition',
                        period === p ? 'bg-white text-brand-500 shadow-sm dark:bg-ink-700 dark:text-white' : 'text-slate-400 dark:text-slate-500',
                      )}
                    >
                      <Icon size={18} />
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="mt-2 flex items-baseline gap-1.5">
              <span className="text-[34px] font-bold leading-none tracking-tight tabular-nums text-slate-900 dark:text-white">{brl(isDay ? dailyTotal : weeklyTotal)}</span>
              <span className="text-[15px] font-medium text-slate-500 dark:text-slate-400">{isDay ? 'por dia' : daily.days < 7 ? 'no total' : 'por semana'}</span>
            </p>
            <p className="mt-1.5 text-[13px] text-slate-500 dark:text-slate-400">
              {daily.days} {daily.days === 1 ? 'dia' : 'dias'} até o pagamento em {fmtDate(daily.payday).slice(0, 5)}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <SpendTile dot="bg-income" label="Débito" value={isDay ? daily.debitPerDay : daily.debitPerWeek} />
              <SpendTile
                dot="bg-brand-500"
                label="Crédito"
                value={isDay ? daily.creditPerDay : daily.creditPerWeek}
              />
            </div>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2 px-4 py-3 text-[12px]">
          <Breakdown label="Contas fixas" value={s.fixed} to="/contas" />
          <Breakdown label="À vista" value={s.cashSpent} to="/despesas" />
          <Breakdown label="Faturas" value={s.creditInvoices} to="/cartoes" />
        </div>
        {s.incomeMissing && (
          <Link to="/receitas" className="flex items-center gap-2 border-t border-slate-100 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-800 dark:border-ink-700 dark:bg-amber-500/10 dark:text-amber-200">
            <Info size={16} /> Nenhuma receita registrada. Toque para cadastrar.
          </Link>
        )}
      </Card>

      {/* 2.2 Reserva, benefícios, crédito e comprometido */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="p-5" onClick={() => nav('/reserva')}>
          <Tile icon={PiggyBank} color="text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15" label="Reserva" />
          <Money cents={reserve} tone="auto" className="mt-2 block text-2xl font-bold" />
          {s.reserveIn > 0 || s.reserveOut > 0 ? (
            <div className="mt-2 space-y-1.5 text-[13px]">
              {s.reserveIn > 0 && <Row label={`Guardado do saldo em ${monthLabel(month)}`} value={s.reserveIn} />}
              {s.reserveOut > 0 && <Row label={`Devolvido ao saldo em ${monthLabel(month)}`} value={s.reserveOut} />}
            </div>
          ) : (
            <p className="mt-1 text-[12px] text-slate-500">Dinheiro guardado — não entra no disponível do mês.</p>
          )}
        </Card>
        <Card className="p-4" onClick={() => nav('/cartoes?tab=benefit')}>
          <Tile icon={Gift} color="text-orange-600 bg-orange-50 dark:bg-orange-500/15" label="Benefícios" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{brl(benefitTotal)}</p>
          <div className="mt-2 space-y-1">
            {benefits.map((b) => (
              <div key={b.card.id} className="flex justify-between text-[13px]">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="h-2 w-2 rounded-full" style={{ background: b.card.color }} />
                  {b.card.name}
                </span>
                <span className={cx('font-semibold tabular-nums', b.balance < 0 ? 'text-expense' : 'text-slate-800 dark:text-slate-100')}>{brl(b.balance)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-4" onClick={() => nav('/cartoes')}>
          <Tile icon={CreditCard} color="text-brand-600 bg-brand-50 dark:bg-brand-500/15 dark:text-brand-100" label="Limite de crédito disponível" />
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{brl(creditAvailable)}</p>
          <div className="mt-2">
            <Progress value={creditLimit ? ((creditLimit - creditAvailable) / creditLimit) * 100 : 0} tone="blue" />
            <p className="mt-1 text-[12px] text-slate-500">de {brl(creditLimit)} em {credits.length} cartões</p>
          </div>
        </Card>
        <Card className="p-5">
          <Tile icon={CalendarClock} color="text-expense bg-expense-soft dark:bg-red-500/15" label="Já comprometido" />
          <div className="mt-2 space-y-1.5 text-[13px]">
            <Row label="Contas pendentes do mês" value={s.fixedPending} out />
            <Row label="Parcelas em faturas futuras" value={future} out />
          </div>
        </Card>
      </div>

      {/* Contas pendentes */}
      <SectionTitle action={<Link to="/contas" className="text-[13px] font-semibold text-brand-500">Ver todas</Link>}>Contas a pagar</SectionTitle>
      <Card>
        {bills.length === 0 ? (
          <div className="flex items-center gap-3 p-4 text-sm text-slate-500">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-income-soft text-income dark:bg-green-500/15">
              <Check size={18} />
            </span>
            {data.bills.length ? 'Todas as contas do mês estão pagas.' : 'Nenhuma conta fixa cadastrada.'}
          </div>
        ) : (
          bills.slice(0, 4).map((b, i) => {
            const c = catById.get(b.bill.categoryId);
            return (
              <div key={b.bill.id} className={cx(i > 0 && 'border-t border-slate-100 dark:border-ink-700')}>
                <ListRow
                  left={<WithOwner who={b.bill.responsible}>{c ? <CategoryIcon icon={c.icon} color={c.color} size={38} /> : <span className="h-[38px] w-[38px]" />}</WithOwner>}
                  title={b.bill.name}
                  subtitle={
                    <span className="inline-flex items-center gap-1.5">
                      <span className={cx(b.overdue && 'font-semibold text-expense')}>
                        {b.overdue ? 'Venceu' : 'Vence'} {fmtDate(b.dueDate)}
                      </span>
                      · <PersonTag who={b.bill.responsible} />
                    </span>
                  }
                  right={
                    <div className="flex items-center gap-2">
                      <Money cents={b.amountCents} className="text-[15px] font-semibold text-slate-900 dark:text-white" />
                      <button
                        onClick={() => void setBillPaid(b.bill.id, month, true)}
                        aria-label={`Marcar ${b.bill.name} como paga`}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-income-soft hover:text-income press:scale-90 dark:bg-ink-700"
                      >
                        <Check size={18} />
                      </button>
                    </div>
                  }
                />
              </div>
            );
          })
        )}
        {bills.length > 4 && (
          <Link to="/contas" className="block border-t border-slate-100 p-3 text-center text-[13px] font-semibold text-brand-500 dark:border-ink-700">
            + {bills.length - 4} contas pendentes
          </Link>
        )}
      </Card>

      {/* Próximo mês */}
      <SectionTitle>Próximo mês</SectionTitle>
      <Card onClick={() => nav('/proximo-mes')} className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[13px] text-slate-500">Saldo projetado para {monthLabel(next.month)}</p>
            <Money cents={next.projectedBalance} tone="auto" className="text-2xl font-bold" />
            <p className="text-[12px] text-slate-500">antes das despesas variáveis</p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
            <TrendingUp size={22} />
          </span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
          <Mini label="Receitas" value={next.income} tone="in" />
          <Mini label="Contas" value={next.fixed} tone="out" />
          <Mini label="Cartões" value={next.installments} tone="out" />
        </div>
      </Card>

      {/* Últimos gastos */}
      <SectionTitle action={<Link to="/despesas" className="text-[13px] font-semibold text-brand-500">Ver todos</Link>}>Últimos gastos</SectionTitle>
      <Card>
        {recent.length === 0 ? (
          <EmptyState icon={Receipt} title="Nenhum gasto ainda" text="Registre o primeiro gasto em poucos segundos." action={<Button onClick={() => openExpense()}>Adicionar gasto</Button>} />
        ) : (
          recent.map((e, i) => {
            const c = catById.get(e.categoryId);
            const card = e.cardId ? cardById.get(e.cardId) : null;
            return (
              <div key={e.id} className={cx(i > 0 && 'border-t border-slate-100 dark:border-ink-700')}>
                <ListRow
                  onClick={() => openExpense(e.id)}
                  left={<WithOwner who={e.responsible}>{c ? <CategoryIcon icon={c.icon} color={c.color} size={38} /> : <span className="h-[38px] w-[38px]" />}</WithOwner>}
                  title={e.description || c?.name || 'Gasto'}
                  subtitle={`${fmtDate(e.date)} · ${card ? card.name : PAYMENT_LABEL[e.method]}${e.installments > 1 ? ` · ${e.installments}x` : ''}`}
                  right={<Money cents={-e.amountCents} className="text-[15px] font-semibold text-slate-900 dark:text-white" />}
                />
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
}

function Tile({ icon: Icon, color, label }: { icon: typeof Wallet; color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={cx('flex h-8 w-8 items-center justify-center rounded-xl', color)}>
        <Icon size={17} />
      </span>
      <span className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">{label}</span>
    </div>
  );
}
function SpendTile({ dot, label, value }: { dot: string; label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-2xl bg-slate-50 p-3 dark:bg-ink-900">
      <span className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500 dark:text-slate-400">
        <span className={cx('h-2 w-2 shrink-0 rounded-full', dot)} />
        {label}
      </span>
      <span className="mt-1 block text-[17px] font-semibold tabular-nums text-slate-900 dark:text-white">{brl(value)}</span>
    </div>
  );
}
function Row({ label, value, out }: { label: string; value: number; out?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-600 dark:text-slate-300">{label}</span>
      <span className={cx('whitespace-nowrap font-semibold tabular-nums', out ? 'text-expense dark:text-expense-dark' : 'text-slate-900 dark:text-white')}>{brl(value)}</span>
    </div>
  );
}
function Breakdown({ label, value, to }: { label: string; value: number; to: string }) {
  return (
    <Link to={to} className="rounded-xl p-1 press:bg-slate-50 dark:press:bg-ink-700">
      <span className="block text-slate-500">{label}</span>
      <span className="block font-semibold tabular-nums text-expense dark:text-expense-dark">{brl(value)}</span>
    </Link>
  );
}
function Mini({ label, value, tone }: { label: string; value: number; tone?: 'in' | 'out' }) {
  return (
    <div className="rounded-xl bg-slate-50 p-2 dark:bg-ink-900">
      <span className="block text-slate-500">{label}</span>
      <span className={cx('block font-semibold tabular-nums', tone === 'out' ? 'text-expense dark:text-expense-dark' : tone === 'in' ? 'text-income' : 'text-slate-800 dark:text-slate-100')}>{brl(value)}</span>
    </div>
  );
}

