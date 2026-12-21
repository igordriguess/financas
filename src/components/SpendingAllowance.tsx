import { useMemo, useState } from 'react';
import { Calendar1, CalendarRange } from 'lucide-react';
import { useStore } from '../store/useStore';
import { dailyAllowance, spendingBases } from '../domain/finance';
import { brl } from '../lib/money';
import { fmtDate } from '../lib/months';
import { cx } from './ui';

/**
 * Bloco "Pode gastar" (por dia / próximos 7 dias).
 * Fora do início por enquanto — mantido aqui para voltar a usar se precisar:
 * basta renderizar <SpendingAllowance /> dentro do card do Dashboard (só no mês atual).
 */
export function SpendingAllowance() {
  const data = useStore((s) => s.data);
  const nextMonthFloor = useStore((st) => st.nextMonthFloorCents);
  /** Crédito vira no fechamento das faturas (dia 1); débito só no dia do pagamento. */
  const bases = useMemo(() => spendingBases(data), [data]);
  const daily = dailyAllowance(bases.debit, bases.nextProjected, nextMonthFloor);
  const dailyTotal = daily.debitPerDay + daily.creditPerDay;
  const weeklyTotal = daily.debitPerWeek + daily.creditPerWeek;
  const [period, setPeriod] = useState<'day' | 'week'>('day');
  const isDay = period === 'day';

  return (
    <div className="border-b border-slate-100 p-5 dark:border-ink-700">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold text-slate-900 dark:text-white">Pode gastar</span>
        <div role="tablist" aria-label="Período" className="flex shrink-0 rounded-[10px] bg-slate-100 p-0.5 dark:bg-ink-900">
          {(['day', 'week'] as const).map((p) => {
            const Icon = p === 'day' ? Calendar1 : CalendarRange;
            const label = p === 'day' ? 'Por dia' : 'Próximos 7 dias';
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
        <span className="text-[15px] font-medium text-slate-500 dark:text-slate-400">{isDay ? 'por dia' : 'em 7 dias'}</span>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <SpendTile
          dot="bg-income"
          label="Débito"
          value={isDay ? daily.debitPerDay : daily.debitPerWeek}
          note={`${daily.days} ${daily.days === 1 ? 'dia' : 'dias'} até o pagamento em ${fmtDate(daily.payday).slice(0, 5)}`}
        />
        <SpendTile
          dot="bg-brand-500"
          label="Crédito"
          value={isDay ? daily.creditPerDay : daily.creditPerWeek}
          note={`${daily.creditDays} ${daily.creditDays === 1 ? 'dia' : 'dias'} até o fechamento em ${fmtDate(daily.closing).slice(0, 5)}`}
        />
      </div>
    </div>
  );
}

function SpendTile({ dot, label, value, note }: { dot: string; label: string; value: number; note?: string }) {
  return (
    <div className="min-w-0">
      <div className="rounded-2xl bg-slate-50 p-3 dark:bg-ink-900">
        <span className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500 dark:text-slate-400">
          <span className={cx('h-2 w-2 shrink-0 rounded-full', dot)} />
          {label}
        </span>
        <span className="mt-1 block text-[17px] font-semibold tabular-nums text-slate-900 dark:text-white">{brl(value)}</span>
      </div>
      {note && <p className="mt-1.5 px-1 text-[12px] leading-snug text-slate-500 dark:text-slate-400">{note}</p>}
    </div>
  );
}
