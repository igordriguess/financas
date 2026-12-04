import { useMemo, useState } from 'react';
import { Check, CheckCircle2, CircleDashed, Info, Plus, Repeat, Sparkles, Trash2, Wallet } from 'lucide-react';
import { useStore } from '../store/useStore';
import { incomeLines, incomeNameTaken, type IncomeLine } from '../domain/finance';
import { PEOPLE, PERSON_LABEL, type IncomeSource, type Person } from '../domain/types';
import { brl } from '../lib/money';
import { addMonths, cmpMonth, dateInMonth, fmtDate, monthLabel, monthOf, monthShort, todayISO } from '../lib/months';
import { Badge, Button, Card, EmptyState, Field, Input, ListRow, Money, MoneyInput, MonthSwitcher, PageHeader, Segmented, SectionTitle, Sheet, cx, useResetOnOpen } from '../components/ui';
import { PersonGlyph, PersonTag } from '../components/people';

export function IncomesPage() {
  const data = useStore((s) => s.data);
  const month = useStore((s) => s.month);
  const [editing, setEditing] = useState<IncomeLine | null>(null);
  const [sourceForm, setSourceForm] = useState<{ open: boolean; source?: IncomeSource }>({ open: false });
  const lines = useMemo(() => incomeLines(data, month), [data, month]);
  const total = lines.reduce((a, l) => a + l.amountCents, 0);
  const received = lines.filter(isReceived).reduce((a, l) => a + l.amountCents, 0);
  const setIncome = useStore((s) => s.setIncome);
  const [toggling, setToggling] = useState<string | null>(null);
  async function toggleReceived(l: IncomeLine) {
    setToggling(l.source.id);
    try {
      const date = monthOf(todayISO()) === month ? todayISO() : dateInMonth(month, 5);
      await setIncome(l.source.id, month, l.amountCents, isReceived(l) ? null : date);
    } catch {
      /* toast */
    } finally {
      setToggling(null);
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader back title="Receitas" subtitle="Valores registrados por mês" actions={<Button size="sm" icon={Plus} onClick={() => setSourceForm({ open: true })}>Nova</Button>} />
      <MonthSwitcher />
      <Card className="mt-5 p-5 md:p-6">
        <p className="text-[13px] text-slate-500">Total de receitas · {monthLabel(month)}</p>
        <Money cents={total} tone="income" className="text-[28px] font-bold" />
        {lines.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2.5 text-[13px]">
            <div className="rounded-2xl bg-income-soft/70 p-3 dark:bg-green-500/10">
              <span className="block text-slate-600 dark:text-slate-300">Recebido</span>
              <span className="block font-semibold tabular-nums text-income">{brl(received)}</span>
            </div>
            <div className="rounded-2xl bg-slate-50 p-3 dark:bg-ink-900">
              <span className="block text-slate-600 dark:text-slate-300">Falta receber</span>
              <span className="block font-semibold tabular-nums text-slate-900 dark:text-white">{brl(total - received)}</span>
            </div>
          </div>
        )}
        {lines.some((l) => l.projected) && <p className="mt-2 text-[12px] text-slate-500">Valores “previstos” seguem o último valor lançado. Toque para confirmar ou alterar.</p>}
        {lines.some((l) => !isReceived(l) && !l.missing) && <p className="mt-2 text-[12px] text-slate-500">Toque no ✓ quando o dinheiro cair na conta — só então ele entra no saldo atual.</p>}
      </Card>

      <SectionTitle>Fontes de receita</SectionTitle>
      <Card>
        {lines.length === 0 ? (
          <EmptyState icon={Wallet} title="Nenhuma receita" text="Cadastre os pagamentos de Igor e Carol." action={<Button onClick={() => setSourceForm({ open: true })}>Nova receita</Button>} />
        ) : (
          lines.map((l, i) => (
            <div key={l.source.id} className={cx('flex items-center', i > 0 && 'border-t border-slate-100 dark:border-ink-700')}>
              <div className="min-w-0 flex-1">
                <ListRow
                  onClick={() => setEditing(l)}
                  left={
                    <span className={cx('flex h-10 w-10 items-center justify-center rounded-2xl', isReceived(l) ? 'bg-income-soft text-income dark:bg-green-500/15' : 'bg-slate-100 text-slate-400 dark:bg-ink-700')}>
                      {isReceived(l) ? <CheckCircle2 size={20} /> : <CircleDashed size={20} />}
                    </span>
                  }
                  title={l.source.name}
                  subtitle={
                    <>
                      <PersonTag who={l.source.responsible} /> ·{' '}
                      {l.missing ? 'sem valor registrado' : l.record?.receivedDate ? `recebido em ${fmtDate(l.record.receivedDate)}` : l.projected ? 'previsto' : 'a receber'}
                    </>
                  }
                  right={
                    <div className="flex flex-col items-end gap-0.5">
                      <Money cents={l.amountCents} className="text-[15px] font-semibold text-slate-900 dark:text-white" />
                      {l.projected && <Badge tone="amber">previsto</Badge>}
                      {l.source.oneOffMonth && <Badge tone="green">dinheiro extra</Badge>}
                    </div>
                  }
                />
              </div>
              {!l.missing && (
                <button
                  onClick={() => void toggleReceived(l)}
                  disabled={toggling === l.source.id}
                  aria-label={isReceived(l) ? `Desmarcar ${l.source.name} como recebida` : `Marcar ${l.source.name} como recebida`}
                  aria-pressed={isReceived(l)}
                  className={cx(
                    'mr-4 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition press:scale-90 disabled:opacity-50 md:mr-5',
                    isReceived(l) ? 'bg-income text-white' : 'bg-slate-100 text-slate-500 hover:bg-income-soft hover:text-income dark:bg-ink-700',
                  )}
                >
                  <Check size={18} />
                </button>
              )}
            </div>
          ))
        )}
      </Card>

      <SectionTitle>Histórico por fonte</SectionTitle>
      <Card className="p-5">
        <HistoryTable />
      </Card>

      <IncomeSheet line={editing} onClose={() => setEditing(null)} />
      <SourceSheet open={sourceForm.open} source={sourceForm.source} onClose={() => setSourceForm({ open: false })} />
    </div>
  );
}

/** Recebida: só quando marcada no ✓ (data de recebimento registrada). */
const isReceived = (l: IncomeLine) => !!l.record?.receivedDate;

function HistoryTable() {
  const data = useStore((s) => s.data);
  const month = useStore((s) => s.month);
  const months = [-5, -4, -3, -2, -1, 0].map((n) => addMonths(month, n));
  // Só receitas com algum valor registrado nos meses exibidos: uma fonte sem valor não tem histórico.
  const sources = data.incomeSources
    .filter((s) => !s.oneOffMonth && data.incomes.some((i) => i.sourceId === s.id && i.amountCents > 0 && months.includes(i.month)))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (!sources.length) return <p className="text-sm text-slate-500">Sem histórico.</p>;
  return (
    <div className="space-y-4">
      {sources.map((s) => {
        const vals = months.map((m) => ({ m, rec: data.incomes.find((i) => i.sourceId === s.id && i.month === m) }));
        return (
          <div key={s.id}>
            <p className="mb-1.5 text-[13px] font-semibold text-slate-700 dark:text-slate-200">{s.name}</p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {vals.map(({ m, rec }, i) => {
                const prev = i > 0 ? vals[i - 1].rec : undefined;
                const changed = rec && prev && rec.amountCents !== prev.amountCents;
                return (
                  <div key={m} className={cx('rounded-xl p-2 text-center', m === month ? 'bg-brand-50 dark:bg-brand-500/10' : 'bg-slate-50 dark:bg-ink-900')}>
                    <p className="text-[11px] text-slate-500">{monthShort(m)}</p>
                    <p className={cx('text-[12px] font-semibold tabular-nums', rec ? 'text-slate-800 dark:text-slate-100' : 'text-slate-400')}>{rec ? brl(rec.amountCents).replace('R$', '').trim() : '—'}</p>
                    {changed && <p className={cx('text-[10px] font-semibold', rec!.amountCents > prev!.amountCents ? 'text-income' : 'text-expense')}>{rec!.amountCents > prev!.amountCents ? '▲' : '▼'} alterado</p>}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function IncomeSheet({ line, onClose }: { line: IncomeLine | null; onClose: () => void }) {
  const month = useStore((s) => s.month);
  const setIncome = useStore((s) => s.setIncome);
  const saveSource = useStore((s) => s.saveIncomeSource);
  const endIncome = useStore((s) => s.endIncome);
  const data = useStore((s) => s.data);
  const del = useStore((s) => s.deleteIncomeSource);
  const confirm = useStore((s) => s.confirm);
  const [busy, setBusy] = useState(false);
  const [askScope, setAskScope] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [f, setF] = useResetOnOpen(!!line, () => ({
    amount: line?.amountCents ?? 0,
    name: line?.source.name ?? '',
    responsible: (line?.source.responsible ?? 'igor') as Person,
  }));
  if (!line) return null;
  const source = line.source;
  const once = !!source.oneOffMonth;
  // Histórico é preservado: só dá para excluir do mês atual em diante.
  const canDelete = cmpMonth(month, monthOf(todayISO())) >= 0;
  const personOptions = PEOPLE.map((p) => ({ value: p, label: <span className="inline-flex items-center gap-1.5"><PersonGlyph who={p} size={17} />{PERSON_LABEL[p]}</span>, ariaLabel: PERSON_LABEL[p] }));
  const amountChanged = f.amount !== line.amountCents;
  const nameTaken = !once && incomeNameTaken(data, f.name, source.id);

  function onSave() {
    // Receita mensal com valor alterado: pergunta se vale só para este mês ou também para os próximos.
    if (!once && amountChanged) setAskScope(true);
    else void save('forward');
  }

  async function removeFrom(scope: 'forward' | 'month') {
    setAskDelete(false);
    setBusy(true);
    try {
      // Só este mês: fica R$ 0 aqui e o mês seguinte mantém o valor atual. Senão, encerra a receita a partir daqui.
      if (scope === 'month') await setIncome(source.id, month, 0, null, 'month');
      else await endIncome(source.id, month);
      onClose();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  }

  async function save(scope: 'forward' | 'month') {
    setAskScope(false);
    setBusy(true);
    try {
      if (f.name.trim() !== source.name || f.responsible !== source.responsible) {
        await saveSource({ ...source, name: f.name, responsible: f.responsible, id: source.id });
      }
      // Recebido/a receber é marcado só pelo ✓ da lista: aqui o estado atual é mantido.
      if (!line!.record || amountChanged) {
        await setIncome(source.id, month, f.amount, line!.record?.receivedDate ?? null, scope);
      }
      onClose();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={once ? 'Editar dinheiro extra' : 'Editar receita'}
      footer={
        <Button size="lg" className="w-full" loading={busy} disabled={!f.name.trim() || nameTaken} onClick={onSave}>
          Salvar
        </Button>
      }
    >
      {askScope && (
        <Sheet open onClose={() => setAskScope(false)} title="Atualizar quais meses?" size="sm">
          <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
            O valor de {source.name} passa de {brl(line.amountCents)} para {brl(f.amount)}.
          </p>
          <div className="mt-5 flex flex-col gap-2 pb-2">
            <Button size="lg" onClick={() => void save('forward')} autoFocus>
              {monthLabel(month)} e os próximos meses
            </Button>
            <Button variant="secondary" size="lg" onClick={() => void save('month')}>
              Só {monthLabel(month)}
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setAskScope(false)}>
              Cancelar
            </Button>
          </div>
        </Sheet>
      )}
      <div className="space-y-6">
        <div className="rounded-3xl bg-slate-50 py-5 dark:bg-ink-900">
          <p className="mb-1 text-center text-[13px] text-slate-500">Valor de {monthLabel(month)}</p>
          <MoneyInput big value={f.amount} onChange={(amount) => setF({ ...f, amount })} />
        </div>

        <Field label={once ? 'De onde veio?' : 'Nome da receita'} error={nameTaken ? 'Já existe uma receita com esse nome' : null}>
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={once ? 'Ex.: Freela, venda, reembolso' : 'Ex.: Salário, aluguel'} maxLength={50} enterKeyHint="done" />
        </Field>

        <Field label={once ? 'Quem recebeu' : 'Responsável'}>
          <Segmented value={f.responsible} onChange={(responsible) => setF({ ...f, responsible })} options={personOptions} />
        </Field>

        {canDelete && (
          <button
            type="button"
            className="flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-[15px] font-semibold text-expense press:bg-expense-soft dark:press:bg-red-500/15"
            onClick={async () => {
              if (!once) return setAskDelete(true);
              // Dinheiro extra só existe neste mês: excluir remove o lançamento inteiro.
              if (await confirm({ title: `Excluir ${source.name}?`, message: `Sai de ${monthLabel(month)}. Os outros meses não mudam.`, confirmText: 'Excluir', danger: true })) {
                await del(source.id);
                onClose();
              }
            }}
          >
            <Trash2 size={18} /> Excluir receita
          </button>
        )}
      </div>

      {askDelete && (
        <Sheet open onClose={() => setAskDelete(false)} title={`Excluir ${source.name} de quais meses?`} size="sm">
          <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">Os meses anteriores a {monthLabel(month)} continuam como estão.</p>
          <div className="mt-5 flex flex-col gap-2 pb-2">
            <Button variant="danger" size="lg" onClick={() => void removeFrom('month')}>
              Só {monthLabel(month)}
            </Button>
            <Button variant="danger" size="lg" onClick={() => void removeFrom('forward')}>
              {monthLabel(month)} e os próximos meses
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setAskDelete(false)}>
              Cancelar
            </Button>
          </div>
        </Sheet>
      )}
    </Sheet>
  );
}

const KINDS = [
  { value: 'monthly' as const, title: 'Todo mês', text: 'Salário, aluguel recebido', icon: Repeat },
  { value: 'once' as const, title: 'Dinheiro extra', text: 'Entra só neste mês', icon: Sparkles },
];

function SourceSheet({ open, source, onClose }: { open: boolean; source?: IncomeSource; onClose: () => void }) {
  const save = useStore((s) => s.saveIncomeSource);
  const addIncome = useStore((s) => s.addIncome);
  const data = useStore((s) => s.data);
  const month = useStore((s) => s.month);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useResetOnOpen(open, () => ({
    name: source?.name ?? '',
    responsible: (source?.responsible ?? 'igor') as Person,
    active: source?.active ?? true,
    kind: (source?.oneOffMonth ? 'once' : 'monthly') as 'monthly' | 'once',
    amount: 0,
  }));
  const isNew = !source;
  // Nova receita com nome de uma já cadastrada reaproveita a mesma (tratado no store, sem aviso aqui).
  const nameTaken = !isNew && f.kind !== 'once' && incomeNameTaken(data, f.name, source?.id);
  const once = f.kind === 'once';

  async function submit() {
    setBusy(true);
    try {
      if (isNew) {
        // Toda receita nova nasce "a receber": só o ✓ da lista marca como recebida.
        await addIncome({ name: f.name, responsible: f.responsible, month, amountCents: f.amount, receivedDate: null, oneOff: once });
      }
      else await save({ ...source, name: f.name, responsible: f.responsible, active: f.active, id: source?.id });
      onClose();
    } catch {
      /* toast */
    } finally {
      setBusy(false);
    }
  }
  const personOptions = PEOPLE.map((p) => ({ value: p, label: <span className="inline-flex items-center gap-1.5"><PersonGlyph who={p} size={17} />{PERSON_LABEL[p]}</span>, ariaLabel: PERSON_LABEL[p] }));
  const submitLabel = isNew ? 'Adicionar' : 'Salvar';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={source ? (source.oneOffMonth ? 'Editar dinheiro extra' : 'Editar receita') : 'Nova receita'}
      footer={
        <Button size="lg" className="w-full" loading={busy} disabled={!f.name.trim() || nameTaken || (isNew && f.amount <= 0)} onClick={submit}>
          {submitLabel}
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Tipo */}
        {isNew && (
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Tipo de receita">
            {KINDS.map((k) => {
              const active = f.kind === k.value;
              return (
                <button
                  key={k.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setF({ ...f, kind: k.value })}
                  className={cx(
                    'flex flex-col items-start gap-2 rounded-2xl p-3.5 text-left transition press:scale-[.98]',
                    active ? 'bg-income-soft ring-2 ring-income dark:bg-green-500/15' : 'bg-slate-100 dark:bg-ink-900',
                  )}
                >
                  <span className={cx('flex h-9 w-9 items-center justify-center rounded-xl', active ? 'bg-income text-white' : 'bg-white text-slate-500 dark:bg-ink-700 dark:text-slate-300')}>
                    <k.icon size={19} />
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold leading-tight text-slate-900 dark:text-white">{k.title}</span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-slate-500 dark:text-slate-400">{k.text}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Valor */}
        {isNew && (
          <div className="rounded-3xl bg-income-soft/70 py-5 dark:bg-green-500/10">
            <p className="mb-1 text-center text-[13px] font-medium text-green-800 dark:text-green-200">{once ? `Valor que entrou em ${monthLabel(month)}` : `Valor por mês, a partir de ${monthLabel(month)}`}</p>
            <MoneyInput big value={f.amount} onChange={(amount) => setF({ ...f, amount })} />
          </div>
        )}

        {/* Descrição */}
        <Field
          label={once ? 'De onde veio?' : 'Nome da receita'}
          error={nameTaken && !isNew ? 'Já existe uma receita com esse nome' : null}
        >
          <Input
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
            placeholder={once ? 'Ex.: Freela, venda, reembolso' : 'Ex.: Salário, aluguel'}
            maxLength={50}
            enterKeyHint="done"
          />
        </Field>

        <Field label={once ? 'Quem recebeu' : 'Responsável'}>
          <Segmented value={f.responsible} onChange={(responsible) => setF({ ...f, responsible })} options={personOptions} />
        </Field>

        {source && !source.active && (
          <Field label="Status">
            <Segmented
              value={f.active ? 'on' : 'off'}
              onChange={(v) => setF({ ...f, active: v === 'on' })}
              options={[
                { value: 'on', label: 'Ativa' },
                { value: 'off', label: 'Inativa' },
              ]}
            />
          </Field>
        )}

        {isNew && (
          <p className="flex items-start gap-2.5 rounded-2xl bg-slate-50 p-3.5 text-[13px] leading-snug text-slate-600 dark:bg-ink-900 dark:text-slate-300">
            <Info size={17} className="mt-px shrink-0 text-slate-400" />
            {once ? `Vale só para ${monthLabel(month)} e não se repete nos meses seguintes.` : `O valor se repete todo mês a partir de ${monthLabel(month)}.`} Quando o dinheiro cair na conta, toque no ✓ da lista para marcar como recebido.
          </p>
        )}

      </div>
    </Sheet>
  );
}
