import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Activity, ArrowDownRight, ArrowUpRight, Check, Circle, ListChecks, Plus, Target, Trash2 } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from './api';
import { Entry, useMoney } from './Money';

type EventSummary = { _id: string; name: string; category: string; target?: number };
type Summary = { income: number; expense: number; balance: number; receivable: number; payable: number };
type DashboardData = { entries: Entry[]; summary: Summary | null };
type TaskItem = { id: string; text: string; done: boolean };
const defaultTasks = ['confirmVenue', 'checkContributions', 'sendUpdate', 'reviewExpenses'];
const makeTaskId = () => typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function Dashboard({ userId = 'account' }: { userId?: string }) {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const [events, setEvents] = useState<EventSummary[]>();
  const [id, setId] = useState('');
  const [data, setData] = useState<DashboardData>();
  const [error, setError] = useState(false);
  useEffect(() => { api('/events').then(list => { setEvents(list); setId(list[0]?._id ?? ''); }).catch(() => setError(true)); }, []);
  useEffect(() => {
    if (!id) return;
    let current = true;
    setData(undefined); setError(false);
    api(`/events/${id}/entries`).then(d => current && setData(d)).catch(e => current && (e.code === 'FORBIDDEN' ? setData({ entries: [], summary: null }) : setError(true)));
    return () => { current = false; };
  }, [id]);
  const storageKey = `eventkhata:dashboard-tasks:${userId}:${id}`;
  const [taskState, setTaskState] = useState<{ eventId: string; tasks: TaskItem[] } | null>(null);
  const [newTask, setNewTask] = useState('');
  useEffect(() => {
    if (!id) return;
    setNewTask('');
    try {
      const saved = localStorage.getItem(storageKey);
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed) && parsed.every(item => item && typeof item === 'object' && 'id' in item && 'text' in item && 'done' in item)) {
        setTaskState({
          eventId: id,
          tasks: (parsed as TaskItem[]).map(item => ({ id: String(item.id), text: String(item.text), done: Boolean(item.done) })),
        });
      } else if (Array.isArray(parsed) && parsed.every(item => typeof item === 'string')) {
        const legacy = (parsed as string[])
          .filter(key => defaultTasks.includes(key))
          .map(key => ({ id: key, text: i18n.t(`dashboard.tasks.${key}`), done: true }));
        setTaskState({ eventId: id, tasks: legacy });
      } else {
        setTaskState({ eventId: id, tasks: [] });
      }
    } catch {
      setTaskState({ eventId: id, tasks: [] });
    }
  }, [id, storageKey, i18n]);
  useEffect(() => {
    if (taskState?.eventId !== id) return;
    try { localStorage.setItem(storageKey, JSON.stringify(taskState.tasks)); } catch { /* storage blocked */ }
  }, [id, storageKey, taskState]);

  const event = events?.find(e => e._id === id);
  const summary = data?.summary;
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + index);
    const dateKey = date.toDateString();
    const amountFor = (kind: Entry['kind']) => (data?.entries ?? [])
      .filter(entry => entry.kind === kind && !entry.cancelReason)
      .flatMap(entry => entry.payments)
      .filter(payment => new Date(payment.date).toDateString() === dateKey)
      .reduce((total, payment) => total + payment.amount, 0);
    return { day: date.toLocaleDateString(`${i18n.language}-IN`, { weekday: 'short' }), income: amountFor('income'), expense: amountFor('expense') };
  }), [data, i18n.language]);
  const totalWeek = days.reduce((total, day) => total + day.income, 0);
  const goalPercent = event?.target && summary ? Math.min(100, Math.round(summary.income / event.target * 100)) : 0;
  const tasks = taskState?.eventId === id ? taskState.tasks : [];
  const completedCount = tasks.filter(task => task.done).length;
  const addTask = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = newTask.trim();
    if (!text || !id) return;
    setTaskState(current => ({
      eventId: id,
      tasks: [...(current?.eventId === id ? current.tasks : []), { id: makeTaskId(), text, done: false }],
    }));
    setNewTask('');
  };
  const toggleTask = (taskId: string) => {
    setTaskState(current => ({
      eventId: id,
      tasks: (current?.eventId === id ? current.tasks : []).map(item => item.id === taskId ? { ...item, done: !item.done } : item),
    }));
  };
  const deleteTask = (taskId: string) => {
    setTaskState(current => ({
      eventId: id,
      tasks: (current?.eventId === id ? current.tasks : []).filter(item => item.id !== taskId),
    }));
  };

  if (error) return <p role="alert">{t('errors.UNKNOWN')}</p>;
  if (!events) return <p>{t('loading')}</p>;
  if (!events.length) return <section className="mx-auto mt-8 max-w-xl rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm"><Activity className="mx-auto mb-3 text-accent" size={28} /><h1 className="text-xl font-bold">{t('overview')}</h1><p className="mt-2 text-slate-600">{t('noEvents')}</p><Link className="btn mt-5 inline-flex" to="/my-events">{t('newEvent')}</Link></section>;

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 pb-2 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{t('overview')}</h1><p className="mt-0.5 text-sm text-slate-500">{event?.name} · {event ? t(`cat.${event.category}`) : ''}</p></div>
        <label className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 shadow-sm"><span className="sr-only">{t('myEvents')}</span><select aria-label={t('myEvents')} className="!w-auto min-w-32 !border-0 !bg-transparent !px-1 !py-1 font-semibold text-ink focus:ring-0" value={id} onChange={e => setId(e.target.value)}>{events.map(e => <option key={e._id} value={e._id}>{e.name}</option>)}</select></label>
      </div>
      {!data ? <div className="panel animate-pulse text-slate-500">{t('loading')}</div> : summary ? <>
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-3" aria-label={t('dashboard.statistics')}>
          <StatCard label={t('today')} value={days[6].income} hint={t('dashboard.todayHint')} icon={<ArrowDownRight size={20} />} tone="mint" money={money} />
          <StatCard label={t('income')} value={summary.income} hint={t('dashboard.recordCount', { count: data.entries.filter(entry => entry.kind === 'income' && !entry.cancelReason).length })} icon={<ArrowUpRight size={20} />} tone="green" money={money} />
          <StatCard label={t('expense')} value={summary.expense} hint={`${t('payable')}: ${money(summary.payable)}`} icon={<ArrowDownRight size={20} />} tone="gray" money={money} />
        </section>

        {!!event?.target && <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-bold"><Target className="text-accent" size={20} />{t('target')}</h2><span className="rounded-full bg-teal-100 px-3 py-1 text-sm font-semibold text-teal-800">{goalPercent}% {t('dashboard.complete')}</span></div>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2"><strong className="text-2xl text-teal-800">{money(summary.income)}</strong><span className="text-sm text-slate-500">{money(event.target)} {t('dashboard.goalSuffix')}</span></div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${goalPercent}%` }} /></div>
        </section>}

        <section className="grid gap-4 lg:grid-cols-2">
          <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-bold">{t('week')}</h2><p className="text-sm text-slate-500">{t('dashboard.dailyIncome')}</p></div><div className="text-right"><strong className="text-lg text-green-700">{money(totalWeek)}</strong><p className="text-xs text-slate-500">{t('dashboard.sevenDayTotal')}</p></div></div>
            <div className="mt-4 h-56 w-full sm:h-60">
              <ResponsiveContainer width="100%" height="100%"><AreaChart data={days} margin={{ top: 16, right: 4, left: 0, bottom: 0 }}>
                <defs><linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0f8b8d" stopOpacity={0.25} /><stop offset="100%" stopColor="#0f8b8d" stopOpacity={0.02} /></linearGradient></defs>
                <CartesianGrid stroke="#dbe4ec" strokeDasharray="4 5" vertical={false} />
                <XAxis dataKey="day" axisLine={{ stroke: '#cbd5e1' }} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis width={48} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} tickFormatter={value => compactMoney(value, i18n.language)} />
                <Tooltip formatter={value => money(Number(value))} contentStyle={{ borderRadius: 8, borderColor: '#dbe4ec' }} />
                <Area type="monotone" dataKey="income" name={t('income')} stroke="#0f8b8d" strokeWidth={3} fill="url(#incomeFill)" activeDot={{ r: 5 }} />
              </AreaChart></ResponsiveContainer>
            </div>
          </article>
          <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-bold">{t('dashboard.incomeExpense')}</h2><p className="text-sm text-slate-500">{t('dashboard.dailyComparison')}</p></div><div className="flex gap-3 text-xs text-slate-600"><span><i className="mr-1.5 inline-block size-2.5 rounded-full bg-accent" />{t('income')}</span><span><i className="mr-1.5 inline-block size-2.5 rounded-full bg-ink" />{t('expense')}</span></div></div>
            <div className="mt-4 h-56 w-full sm:h-60">
              <ResponsiveContainer width="100%" height="100%"><BarChart data={days} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#dbe4ec" strokeDasharray="4 5" vertical={false} />
                <XAxis dataKey="day" axisLine={{ stroke: '#cbd5e1' }} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis width={48} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} tickFormatter={value => compactMoney(value, i18n.language)} />
                <Tooltip formatter={value => money(Number(value))} contentStyle={{ borderRadius: 8, borderColor: '#dbe4ec' }} />
                <Bar dataKey="income" name={t('income')} fill="#0f8b8d" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name={t('expense')} fill="#20262e" radius={[4, 4, 0, 0]} />
              </BarChart></ResponsiveContainer>
            </div>
          </article>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 font-bold"><ListChecks className="text-accent" size={21} />{t('dashboard.taskList')}</h2><p className="text-sm text-slate-500">{tasks.length ? t('dashboard.taskCount', { done: completedCount, count: tasks.length }) : event?.name}</p></div><Link to="/my-events" className="text-sm font-semibold text-accent hover:underline">{t('myEvents')}</Link></div>
          <form onSubmit={addTask} className="mb-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={newTask}
              onChange={e => setNewTask(e.target.value)}
              maxLength={160}
              placeholder={t('dashboard.addTaskPlaceholder')}
              aria-label={t('dashboard.addTaskPlaceholder')}
              className="min-h-11 flex-1 !rounded-lg !border-slate-200 text-sm focus:!border-accent focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
            <button type="submit" disabled={!newTask.trim()} className="btn flex min-h-11 shrink-0 items-center justify-center gap-1.5 !rounded-lg text-sm">
              <Plus size={18} />
              {t('dashboard.addTask')}
            </button>
          </form>
          {tasks.length ? (
            <ul className="divide-y divide-slate-100">
              {tasks.map(task => (
                <li key={task.id} className="flex items-center gap-2 py-1">
                  <button type="button" className="flex min-h-12 min-w-0 flex-1 items-center gap-3 py-2 text-left" aria-pressed={task.done} onClick={() => toggleTask(task.id)}>
                    {task.done ? <Check className="shrink-0 rounded-full bg-accent p-1 text-white" size={25} /> : <Circle className="shrink-0 text-slate-300" size={25} />}
                    <span className={`min-w-0 flex-1 break-words text-sm sm:text-base ${task.done ? 'text-slate-500 line-through' : 'text-ink'}`}>{task.text}</span>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs ${task.done ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'}`}>{task.done ? t('dashboard.done') : t('pending')}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={t('dashboard.deleteTask')}
                    title={t('dashboard.deleteTask')}
                    onClick={() => deleteTask(task.id)}
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={17} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">{t('dashboard.noTasks')}</p>
          )}
        </section>
      </> : <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">{t('errors.FORBIDDEN')}</p>}
    </div>
  );
}

function StatCard({ label, value, hint, icon, tone, money }: { label: string; value: number; hint: string; icon: React.ReactNode; tone: 'mint' | 'green' | 'gray'; money: (amount: number) => string }) {
  const iconTone = tone === 'mint' ? 'bg-teal-100 text-teal-800' : tone === 'green' ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600';
  const amountTone = tone === 'gray' ? 'text-red-700' : 'text-green-700';
  return <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between gap-2"><p className="text-sm text-slate-500">{label}</p><span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>{icon}</span></div><strong className={`mt-3 block break-words text-xl font-bold sm:text-2xl ${amountTone}`}>{money(value)}</strong><p className="mt-1 truncate text-sm text-slate-500">{hint}</p></article>;
}

function compactMoney(value: number, language: string) {
  const amount = value / 100;
  if (amount >= 1000) return `₹${new Intl.NumberFormat(`${language}-IN`, { notation: 'compact', maximumFractionDigits: 0 }).format(amount)}`;
  return `₹${Math.round(amount)}`;
}
