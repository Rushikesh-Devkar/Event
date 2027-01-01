import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity, AlertTriangle, ArrowUpRight, CalendarDays, CheckCircle2, Clock3,
  MoreHorizontal, Search, ShieldAlert, Users, X,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { api, ApiError } from './api';
import AdminShell from './AdminShell';

type AdminUser = {
  _id: string;
  name: string;
  email: string;
  active: boolean;
  isAdmin: boolean;
  createdAt: string;
  lastLogin?: string;
  today: number;
  week: number;
  events: number;
  entries: number;
  cancelled: number;
};

type AdminEvent = {
  _id: string;
  name: string;
  category: string;
  scope?: string;
  status: string;
  createdAt: string;
  ownerId?: { name?: string; email?: string } | null;
};

type AdminActivity = {
  _id: string;
  action: string;
  at: string;
  userId?: { name?: string; email?: string } | null;
};

type Overview = {
  users: AdminUser[];
  events: AdminEvent[];
  activity: AdminActivity[];
  activeUsersByDay: { day: string; activeUsers: number }[];
};

const pageSize = 10;
const chartColors = ['#4f46e5', '#818cf8', '#a5b4fc', '#c7d2fe', '#64748b', '#94a3b8', '#cbd5e1'];
function errorText(error: unknown, t: (key: string) => string) {
  if (error instanceof ApiError) {
    if (error.code === 'HAS_EVENTS') return t('admin.hasEvents');
    if (error.code === 'FORBIDDEN') return t('admin.forbidden');
    if (error.code === 'NOT_FOUND') return t('admin.notFound');
  }
  return t('admin.requestFailed');
}

function formatDate(value: string | undefined, language: string, t: (key: string) => string) {
  if (!value) return t('admin.never');
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(`${language}-IN`, { dateStyle: 'medium', timeStyle: 'short' });
}

function formatDay(value: string, language: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(`${language}-IN`, { weekday: 'short' });
}

function minutesLabel(minutes: number, t: (key: string, options?: Record<string, number>) => string) {
  if (!minutes) return '0m';
  const hours = Math.floor(minutes / 60);
  return hours ? t('admin.hours', { hours, minutes: minutes % 60 }) : t('admin.minutes', { count: minutes });
}

function formatActivityAction(action: string, t: (key: string) => string) {
  if (action === 'login') return t('admin.loginAction');
  const [method, ...path] = action.split(' ');
  const labelKey = method === 'GET' ? 'admin.readAction'
    : method === 'POST' ? 'admin.createAction'
      : method === 'PATCH' || method === 'PUT' ? 'admin.updateAction'
        : method === 'DELETE' ? 'admin.deleteAction' : 'admin.otherAction';
  return path.length ? `${t(labelKey)} · ${path.join(' ')}` : action.replace(/[_-]/g, ' ');
}

function StatusBadge({ children, tone = 'slate' }: { children: React.ReactNode; tone?: 'slate' | 'green' | 'amber' | 'red' }) {
  const colors = {
    slate: 'bg-slate-100 text-slate-600',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${colors[tone]}`}>{children}</span>;
}

function Pagination({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (page: number) => void }) {
  const { t } = useTranslation();
  if (total === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
      <span>{t('admin.showing', { from: (page - 1) * pageSize + 1, to: Math.min(page * pageSize, total), total })}</span>
      <div className="flex items-center gap-2">
        <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">{t('admin.previous')}</button>
        <span className="min-w-16 text-center text-xs">{t('admin.pageOf', { page, pages })}</span>
        <button disabled={page >= pages} onClick={() => onPage(page + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">{t('admin.next')}</button>
      </div>
    </div>
  );
}

function PageHeading({ eyebrow, title, description, count }: { eyebrow: string; title: string; description: string; count?: number }) {
  const { t } = useTranslation();
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">{eyebrow}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{title}</h2><p className="mt-1 text-sm text-slate-500">{description}</p></div>
      {count !== undefined && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{count.toLocaleString()} {t('admin.total')}</span>}
    </div>
  );
}

export default function Admin({ user, onLogout, onLanguageChange }: {
  user: { name: string; email: string };
  onLogout: () => Promise<void>;
  onLanguageChange: (language: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const location = useLocation();
  const [data, setData] = useState<Overview>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try { setData(await api<Overview>('/admin/overview')); }
    catch (error) { setLoadError(errorText(error, t)); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const page = location.pathname.replace(/\/+$/, '').split('/').pop() || 'admin';
  const title = page === 'users' ? t('admin.users') : page === 'events' ? t('admin.events') : page === 'activity' ? t('admin.activity') : page === 'advertisement' ? t('admin.advertisement') : page === 'support' ? t('admin.support') : t('admin.dashboard');
  const query = search.trim().toLocaleLowerCase();
  const selectedUser = data?.users.find(item => item._id === selectedUserId);

  const perform = async (prompt: string, path: string, method: 'PATCH' | 'DELETE', body?: unknown) => {
    if (!window.confirm(prompt)) return;
    setActionError('');
    setPendingAction(true);
    try {
      await api(path, method, body);
      if (method === 'DELETE' && path.includes('/users/')) setSelectedUserId(null);
      await load();
    } catch (error) { setActionError(errorText(error, t)); }
    finally { setPendingAction(false); }
  };

  return (
    <AdminShell title={title} name={user.name} email={user.email} search={search} onSearch={setSearch} onLogout={onLogout} onLanguageChange={onLanguageChange}>
      {loadError ? (
        <div className="mx-auto max-w-xl rounded-2xl border border-red-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600"><AlertTriangle size={22} /></div>
          <h2 className="mt-4 text-lg font-semibold">{t('admin.couldNotLoad')}</h2><p role="alert" className="mt-2 text-sm text-slate-500">{loadError}</p>
          <button onClick={() => void load()} className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">{t('admin.tryAgain')}</button>
        </div>
      ) : loading || !data ? (
        <div className="space-y-5" aria-label={t('admin.loadingData')}><div className="h-24 animate-pulse rounded-2xl bg-slate-200" /><div className="grid gap-4 md:grid-cols-2"><div className="h-72 animate-pulse rounded-2xl bg-slate-200" /><div className="h-72 animate-pulse rounded-2xl bg-slate-200" /></div></div>
      ) : (
        <>
          {actionError && <div role="alert" className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{actionError}</span><button aria-label={t('admin.dismissError')} onClick={() => setActionError('')}><X size={16} /></button></div>}
          {page === 'users' && <UsersPage data={data} query={query} selectedUser={selectedUser} onSelect={setSelectedUserId} onAction={perform} pending={pendingAction} />}
          {page === 'events' && <EventsPage events={data.events} query={query} onAction={perform} pending={pendingAction} />}
          {page === 'activity' && <ActivityPage activity={data.activity} query={query} />}
          {page === 'advertisement' && <AdvertisementPage />}
          {page === 'support' && <SupportPage query={query} />}
          {page !== 'users' && page !== 'events' && page !== 'activity' && page !== 'advertisement' && page !== 'support' && <DashboardPage data={data} query={query} />}
        </>
      )}
    </AdminShell>
  );
}

type AdvertisementDraft = { _id: string; title: string; message: string; linkLabel: string; linkUrl: string; imageDataUrl: string; active: boolean };
async function prepareAdImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('image');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / bitmap.width, 1000 / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.8));
  if (!blob || blob.size > 1_400_000) throw new Error('image');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('image'));
    reader.onerror = () => reject(new Error('image'));
    reader.readAsDataURL(blob);
  });
}
function AdvertisementPage() {
  const { t } = useTranslation();
  const [ads, setAds] = useState<AdvertisementDraft[]>([]);
  const [slot, setSlot] = useState('ad1');
  const [draft, setDraft] = useState<AdvertisementDraft>({ _id: 'ad1', title: '', message: '', linkLabel: '', linkUrl: '', imageDataUrl: '', active: false });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { api<AdvertisementDraft[]>('/admin/ads').then(items => { setAds(items); setDraft(items[0]); }).catch(() => setError(t('admin.adLoadError'))).finally(() => setLoading(false)); }, [t]);
  const update = (key: keyof AdvertisementDraft, value: string | boolean) => setDraft(current => ({ ...current, [key]: value }));
  const selectImage = async (file?: File) => {
    if (!file) return;
    setError('');
    try { update('imageDataUrl', await prepareAdImage(file)); }
    catch { setError(t('admin.adImageError')); }
  };
  const chooseSlot = (next: string) => {
    setSlot(next);
    if (next !== 'all') setDraft(ads.find(ad => ad._id === next) ?? { _id: next, title: '', message: '', linkLabel: '', linkUrl: '', imageDataUrl: '', active: false });
    else setDraft(ads[0] ?? { _id: 'all', title: '', message: '', linkLabel: '', linkUrl: '', imageDataUrl: '', active: false });
    setNotice(''); setError('');
  };
  const save = async (active: boolean) => {
    setSaving(true); setNotice(''); setError('');
    try {
      const response = await api<AdvertisementDraft | AdvertisementDraft[]>(`/admin/ads/${slot}`, 'PUT', { ...draft, active });
      const saved = Array.isArray(response) ? response : [response];
      setAds(current => slot === 'all' ? saved : current.map(ad => ad._id === slot ? saved[0] : ad));
      setDraft(saved[0]);
      setNotice(slot === 'all' ? t(active ? 'admin.adAllPublished' : 'admin.adAllSaved') : t(active ? 'admin.adPublished' : 'admin.adSaved'));
    } catch { setError(t('admin.adSaveError')); }
    finally { setSaving(false); }
  };
  return <>
    <PageHeading eyebrow={t('admin.management')} title={t('admin.advertisement')} description={t('admin.adDescription')} />
    {loading ? <div className="h-64 animate-pulse rounded-2xl bg-slate-200" /> : <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(280px,0.7fr)]">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={t('admin.adSlots')}>
          {['ad1', 'ad2', 'ad3', 'all'].map(value => <button key={value} type="button" aria-pressed={slot === value} onClick={() => chooseSlot(value)} className={`min-h-10 rounded-lg px-4 text-sm font-semibold transition ${slot === value ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>{t(`admin.${value === 'all' ? 'adAll' : value}`)}</button>)}
        </div>
        <p className="mb-4 text-sm text-indigo-700">{t(slot === 'all' ? 'admin.adAllHelp' : `admin.${slot}Help`)}</p>
        <h3 className="font-semibold text-slate-900">{t('admin.adEditor')}</h3><p className="mt-1 text-sm text-slate-500">{t('admin.adEditorHelp')}</p>
        <div className="mt-5 space-y-4">
          <label className="block text-sm font-medium text-slate-700">{t('admin.adTitle')}<input maxLength={100} value={draft.title} onChange={event => update('title', event.target.value)} className="mt-1.5 !w-full" /></label>
          <label className="block text-sm font-medium text-slate-700">{t('admin.adMessage')}<textarea maxLength={280} rows={4} value={draft.message} onChange={event => update('message', event.target.value)} className="mt-1.5 !w-full resize-y" /></label>
          <div><label className="block text-sm font-medium text-slate-700">{t('admin.adImage')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => void selectImage(event.target.files?.[0])} className="mt-1.5 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100" /></label><p className="mt-1 text-xs text-slate-500">{t('admin.adImageHelp')}</p>{draft.imageDataUrl && <button type="button" onClick={() => update('imageDataUrl', '')} className="mt-2 text-xs font-semibold text-red-700 hover:underline">{t('admin.adRemoveImage')}</button>}</div>
          <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium text-slate-700">{t('admin.adLinkLabel')}<input maxLength={40} value={draft.linkLabel} onChange={event => update('linkLabel', event.target.value)} className="mt-1.5 !w-full" /></label><label className="block text-sm font-medium text-slate-700">{t('admin.adLinkUrl')}<input maxLength={500} type="text" placeholder="https://…" value={draft.linkUrl} onChange={event => update('linkUrl', event.target.value)} className="mt-1.5 !w-full" /></label></div>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}{notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4"><button disabled={saving} onClick={() => void save(false)} className="min-h-10 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{t('admin.adSaveDraft')}</button><button disabled={saving || (!draft.title.trim() && !draft.message.trim() && !draft.imageDataUrl)} onClick={() => void save(true)} className="min-h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{draft.active ? t('admin.adUpdatePublish') : t('admin.adPublish')}</button>{draft.active && <button disabled={saving} onClick={() => void save(false)} className="min-h-10 rounded-lg border border-amber-200 px-4 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50">{t('admin.adUnpublish')}</button>}</div>
        </div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><div className="flex items-center justify-between"><h3 className="font-semibold text-slate-900">{t('admin.adPreview')}</h3><StatusBadge tone={draft.active ? 'green' : 'slate'}>{draft.active ? t('admin.adLive') : t('admin.adHidden')}</StatusBadge></div><p className="mb-3 mt-1 text-sm text-slate-500">{t('admin.adPreviewHelp')}</p><div className="overflow-hidden rounded-xl border border-teal-100 bg-white shadow-sm">{draft.imageDataUrl && <img src={draft.imageDataUrl} alt={draft.title || t('admin.adImage')} className="max-h-72 w-full object-cover" />}<div className="px-4 py-3"><span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">{t('landing.announcement')}</span><h4 className="mt-0.5 text-sm font-semibold text-slate-800">{draft.title || t('admin.adTitlePlaceholder')}</h4><p className="text-sm text-slate-600">{draft.message || t('admin.adMessagePlaceholder')}</p>{draft.linkUrl && <span className="mt-3 inline-flex rounded-lg bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800">{draft.linkLabel || t('landing.openAnnouncement')} →</span>}</div></div></section>
    </div>}
  </>;
}

function DashboardPage({ data, query }: { data: Overview; query: string }) {
  const { t, i18n } = useTranslation();
  const members = data.users.filter(user => !user.isAdmin);
  const activeToday = members.filter(user => user.today > 0).length;
  const activeWeek = members.filter(user => user.week > 0).length;
  const dormant = members.filter(user => !user.week && !user.events && !user.entries);
  const cancelledUsers = members.filter(user => user.cancelled > 0);
  const categoryData = Array.from(new Set(data.events.map(event => event.category))).map(category => ({
    category: t(`cat.${category}`),
    events: data.events.filter(event => event.category === category).length,
  })).sort((a, b) => b.events - a.events);
  const activeData = data.activeUsersByDay.map(item => ({ day: formatDay(item.day, i18n.language), activeUsers: item.activeUsers }));
  const topUsers = [...members].filter(user => user.week > 0).sort((a, b) => b.week - a.week).slice(0, 5);
  const recent = data.activity.filter(item => `${formatActivityAction(item.action, t)} ${item.action} ${item.userId?.name ?? ''} ${item.userId?.email ?? ''}`.toLocaleLowerCase().includes(query)).slice(0, 5);
  const needsAttention = [
    ...members.filter(user => !user.active).map(user => ({ user, label: t('admin.accountInactiveSignal'), tone: 'amber' as const })),
    ...dormant.filter(user => user.active).slice(0, 4).map(user => ({ user, label: t('admin.noRecentUsage'), tone: 'slate' as const })),
    ...cancelledUsers.filter(user => user.active).slice(0, 3).map(user => ({ user, label: t('admin.cancelledEntrySignal', { count: user.cancelled }), tone: 'red' as const })),
  ].slice(0, 6);
  const kpis = [
    { label: t('admin.totalAccounts'), value: members.length, icon: Users, hint: `${members.filter(user => user.active).length} ${t('admin.activeAccounts')}` },
    { label: t('admin.activeToday'), value: activeToday, icon: Activity, hint: t('admin.usageToday') },
    { label: t('admin.activeThisWeek'), value: activeWeek, icon: Clock3, hint: t('admin.usageWeek') },
    { label: t('admin.totalEvents'), value: data.events.length, icon: CalendarDays, hint: t('admin.allOwners') },
  ];

  return (
    <>
      <PageHeading eyebrow={t('admin.overview')} title={t('admin.welcome')} description={t('admin.welcomeDescription')} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, hint }) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between"><span className="text-sm font-medium text-slate-500">{label}</span><span className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Icon size={18} /></span></div>
          <p className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">{value.toLocaleString(`${i18n.language}-IN`)}</p><p className="mt-1 text-xs text-slate-500">{hint}</p>
        </article>)}
      </div>
      <div className="grid gap-5 xl:grid-cols-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-3">
          <div className="mb-4 flex items-start justify-between"><div><h3 className="font-semibold text-slate-900">{t('admin.activeAccountsChart')}</h3><p className="mt-1 text-xs text-slate-500">{t('admin.dailyActive')}</p></div><span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{t('admin.sevenDays')}</span></div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%"><BarChart data={activeData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" /><XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
              <Tooltip cursor={{ fill: '#eef2ff' }} contentStyle={{ borderRadius: 12, borderColor: '#e2e8f0', fontSize: 12 }} />
              <Bar dataKey="activeUsers" name={t('admin.activeAccountsChart')} fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={38} />
            </BarChart></ResponsiveContainer>
          </div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="mb-4"><h3 className="font-semibold text-slate-900">{t('admin.eventsByCategory')}</h3><p className="mt-1 text-xs text-slate-500">{t('admin.eventDistribution')}</p></div>
          {categoryData.length ? <div className="flex h-64 items-center">
            <div className="h-56 min-w-0 flex-1"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categoryData} dataKey="events" nameKey="category" innerRadius={55} outerRadius={88} paddingAngle={3}>
              {categoryData.map((item, index) => <Cell key={item.category} fill={chartColors[index % chartColors.length]} />)}
            </Pie><Tooltip contentStyle={{ borderRadius: 12, borderColor: '#e2e8f0', fontSize: 12 }} /></PieChart></ResponsiveContainer></div>
            <div className="max-h-56 w-32 shrink-0 space-y-2 overflow-auto pr-1">{categoryData.map((item, index) => <div key={item.category} className="flex items-center gap-2 text-xs"><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: chartColors[index % chartColors.length] }} /><span className="min-w-0 flex-1 truncate text-slate-500">{item.category}</span><span className="font-semibold text-slate-800">{item.events}</span></div>)}</div>
          </div> : <EmptyState title={t('admin.noEventsYet')} description={t('admin.categoriesAppear')} />}
        </section>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="font-semibold text-slate-900">{t('admin.topAccounts')}</h3><p className="mt-1 text-xs text-slate-500">{t('admin.rankedUsage')}</p></div><ArrowUpRight size={18} className="text-slate-400" /></div>
          {topUsers.length ? <div className="divide-y divide-slate-100">{topUsers.map((item, index) => <div key={item._id} className="flex items-center gap-3 px-5 py-3">
            <span className="flex size-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-500">{index + 1}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-800">{item.name}</span><span className="block truncate text-xs text-slate-500">{item.email}</span></span><span className="text-sm font-semibold text-slate-700">{minutesLabel(item.week, t)}</span>
          </div>)}</div> : <EmptyState title={t('admin.noUsage')} description={t('admin.accountsShowHere')} />}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4"><ShieldAlert size={17} className="text-amber-600" /><div><h3 className="font-semibold text-slate-900">{t('admin.needsAttention')}</h3><p className="mt-1 text-xs text-slate-500">{t('admin.accountSignals')}</p></div></div>
          {needsAttention.length ? <div className="divide-y divide-slate-100">{needsAttention.map(({ user: item, label, tone }) => <div key={`${item._id}-${label}`} className="flex items-center gap-2 px-5 py-3"><span className="min-w-0 flex-1 truncate text-sm text-slate-700">{item.name}</span><StatusBadge tone={tone}>{label}</StatusBadge></div>)}</div> : <div className="p-5 text-sm text-slate-500"><CheckCircle2 size={17} className="mb-2 text-emerald-600" />{t('admin.noAttention')}</div>}
        </section>
      </div>
      <section className="mt-5 rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="font-semibold text-slate-900">{t('admin.recentActivity')}</h3><p className="mt-1 text-xs text-slate-500">{t('admin.latestActions')}</p></div><Activity size={18} className="text-slate-400" /></div>
        {recent.length ? <div className="divide-y divide-slate-100">{recent.map(item => <ActivityRow key={item._id} item={item} />)}</div> : <EmptyState title={query ? t('admin.noMatchingActivity') : t('admin.noActivityYet')} description={query ? t('admin.trySearchPhrase') : t('admin.activityWillAppear')} />}
      </section>
    </>
  );
}

function UsersPage({ data, query, selectedUser, onSelect, onAction, pending }: {
  data: Overview; query: string; selectedUser?: AdminUser; onSelect: (id: string | null) => void;
  onAction: (prompt: string, path: string, method: 'PATCH' | 'DELETE', body?: unknown) => Promise<void>; pending: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const filtered = useMemo(() => data.users.filter(user => {
    const matchesText = `${user.name} ${user.email}`.toLocaleLowerCase().includes(query);
    return matchesText && (filter === 'all' || (filter === 'active' ? user.active : !user.active));
  }).sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'events' ? b.events - a.events : sort === 'usage' ? b.week - a.week : Date.parse(b.createdAt) - Date.parse(a.createdAt)), [data.users, filter, query, sort]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <>
      <PageHeading eyebrow={t('admin.directory')} title={t('admin.users')} description={t('admin.usersDescription')} count={filtered.length} />
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-slate-500"><Users size={16} /> {t('admin.accountDirectory')}</div>
          <div className="flex flex-wrap gap-2">
            <select aria-label={t('admin.status')} value={filter} onChange={event => { setFilter(event.target.value); setPage(1); }} className="!w-auto !rounded-lg !border-slate-200 !py-2 text-sm"><option value="all">{t('admin.allAccounts')}</option><option value="active">{t('admin.active')}</option><option value="inactive">{t('admin.deactivated')}</option></select>
            <select aria-label={t('admin.sortUsers')} value={sort} onChange={event => setSort(event.target.value)} className="!w-auto !rounded-lg !border-slate-200 !py-2 text-sm"><option value="newest">{t('admin.recentlyJoined')}</option><option value="name">{t('admin.name')}</option><option value="events">{t('admin.mostEvents')}</option><option value="usage">{t('admin.mostUsage')}</option></select>
          </div>
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[690px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">{t('admin.account')}</th><th className="px-4 py-3">{t('admin.status')}</th><th className="px-4 py-3">{t('admin.eventsColumn')}</th><th className="px-4 py-3">{t('admin.usageSevenDays')}</th><th className="px-4 py-3">{t('admin.lastLogin')}</th><th className="px-4 py-3" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map(item => <tr key={item._id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3"><button onClick={() => onSelect(item._id)} className="flex min-w-0 items-center gap-3 text-left"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">{item.name.slice(0, 1).toUpperCase()}</span><span className="min-w-0"><span className="block max-w-56 truncate font-medium text-slate-800">{item.name}{item.isAdmin && <span className="ml-1.5 text-xs font-normal text-slate-400">{t('admin.adminBadge')}</span>}</span><span className="block max-w-56 truncate text-xs text-slate-500">{item.email}</span></span></button></td>
                <td className="px-4 py-3">{item.isAdmin ? <StatusBadge>{t('admin.adminBadge')}</StatusBadge> : <StatusBadge tone={item.active ? 'green' : 'amber'}>{item.active ? t('admin.active') : t('admin.deactivated')}</StatusBadge>}</td>
                <td className="px-4 py-3 font-medium text-slate-700">{item.events.toLocaleString(`${i18n.language}-IN`)}</td><td className="px-4 py-3 text-slate-600">{minutesLabel(item.week, t)}</td><td className="px-4 py-3 text-xs text-slate-500">{formatDate(item.lastLogin, i18n.language, t)}</td>
                <td className="px-4 py-3"><button aria-label={t('admin.viewUser', { name: item.name })} onClick={() => onSelect(item._id)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><MoreHorizontal size={18} /></button></td>
              </tr>)}
              {!visible.length && <tr><td colSpan={6}><EmptyState title={query ? t('admin.noMatchingUsers') : t('admin.noUsers')} description={query ? t('admin.tryUserFilters') : t('admin.usersWillAppear')} /></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="divide-y divide-slate-100 md:hidden">
          {visible.map(item => <article key={item._id} className="space-y-3 p-4">
            <div className="flex items-start gap-3">
              <button onClick={() => onSelect(item._id)} className="min-w-0 flex-1 text-left">
                <span className="block break-words font-semibold text-slate-800">{item.name}{item.isAdmin && <span className="ml-1 text-xs font-normal text-slate-400">{t('admin.adminBadge')}</span>}</span>
                <span className="block break-all text-xs text-slate-500">{item.email}</span>
              </button>
              <button aria-label={t('admin.viewUser', { name: item.name })} onClick={() => onSelect(item._id)} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"><MoreHorizontal size={18} /></button>
            </div>
            {item.isAdmin ? <StatusBadge>{t('admin.adminBadge')}</StatusBadge> : <StatusBadge tone={item.active ? 'green' : 'amber'}>{item.active ? t('admin.active') : t('admin.deactivated')}</StatusBadge>}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <p><span className="block text-xs text-slate-500">{t('admin.eventsColumn')}</span><strong>{item.events.toLocaleString(`${i18n.language}-IN`)}</strong></p>
              <p><span className="block text-xs text-slate-500">{t('admin.usageSevenDays')}</span><strong>{minutesLabel(item.week, t)}</strong></p>
              <p className="col-span-2"><span className="block text-xs text-slate-500">{t('admin.lastLogin')}</span><span>{formatDate(item.lastLogin, i18n.language, t)}</span></p>
            </div>
          </article>)}
          {!visible.length && <EmptyState title={query ? t('admin.noMatchingUsers') : t('admin.noUsers')} description={query ? t('admin.tryUserFilters') : t('admin.usersWillAppear')} />}
        </div>
        <Pagination page={currentPage} pages={pages} total={filtered.length} onPage={setPage} />
      </section>
      {selectedUser && <UserDrawer user={selectedUser} onClose={() => onSelect(null)} onAction={onAction} pending={pending} />}
    </>
  );
}

function UserDrawer({ user, onClose, onAction, pending }: {
  user: AdminUser; onClose: () => void; onAction: (prompt: string, path: string, method: 'PATCH' | 'DELETE', body?: unknown) => Promise<void>; pending: boolean;
}) {
  const { t, i18n } = useTranslation();
  return (
    <div className="fixed inset-0 z-[60]">
      <button aria-label={t('admin.closeUserDetails')} className="absolute inset-0 bg-slate-950/40" onClick={onClose} />
      <aside role="dialog" aria-modal="true" aria-labelledby="user-drawer-title" className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5"><div><p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">{t('admin.accountDetails')}</p><h2 id="user-drawer-title" className="mt-1 text-xl font-semibold text-slate-900">{user.name}</h2></div><button onClick={onClose} aria-label={t('close')} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={19} /></button></div>
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div><p className="text-xs font-medium uppercase tracking-wide text-slate-400">{t('admin.emailAddress')}</p><p className="mt-1 break-all text-sm font-medium text-slate-800">{user.email}</p><div className="mt-3"><StatusBadge tone={user.active ? 'green' : 'amber'}>{user.active ? t('admin.activeAccount') : t('admin.deactivated')}</StatusBadge></div></div>
          <div className="grid grid-cols-2 gap-3">{[
            [t('admin.eventsOwned'), user.events], [t('admin.entriesCreated'), user.entries], [t('admin.cancelledEntriesLabel'), user.cancelled], [t('admin.usageTodayLabel'), minutesLabel(user.today, t)], [t('admin.usageWeekLabel'), minutesLabel(user.week, t)], [t('admin.lastLogin'), formatDate(user.lastLogin, i18n.language, t)],
          ].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 break-words text-sm font-semibold text-slate-800">{value}</p></div>)}</div>
          <div><p className="text-xs font-medium uppercase tracking-wide text-slate-400">{t('admin.accountCreated')}</p><p className="mt-1 text-sm text-slate-700">{formatDate(user.createdAt, i18n.language, t)}</p></div>
          {user.isAdmin && <div className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm text-amber-800">{t('admin.adminProtected')}</div>}
        </div>
        {!user.isAdmin && <div className="space-y-2 border-t border-slate-100 p-5">
          <button disabled={pending} onClick={() => void onAction(t(user.active ? 'admin.confirmDeactivate' : 'admin.confirmActivate', { email: user.email }), `/admin/users/${user._id}`, 'PATCH', { active: !user.active })}
            className="flex h-10 w-full items-center justify-center rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">{user.active ? t('admin.deactivateAccount') : t('admin.activateAccount')}</button>
          <button disabled={pending} onClick={() => void onAction(t('admin.confirmDeleteUser', { email: user.email }), `/admin/users/${user._id}`, 'DELETE')}
            className="h-10 w-full rounded-lg border border-red-200 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">{t('admin.deleteAccount')}</button>
        </div>}
      </aside>
    </div>
  );
}

function EventsPage({ events, query, onAction, pending }: {
  events: AdminEvent[]; query: string; onAction: (prompt: string, path: string, method: 'PATCH' | 'DELETE', body?: unknown) => Promise<void>; pending: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const categories = Array.from(new Set(events.map(event => event.category))).sort();
  const statuses = Array.from(new Set(events.map(event => event.status))).sort();
  const filtered = events.filter(event => `${event.name} ${event.ownerId?.name ?? ''} ${event.ownerId?.email ?? ''}`.toLocaleLowerCase().includes(query))
    .filter(event => (category === 'all' || event.category === category) && (status === 'all' || event.status === status))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <>
      <PageHeading eyebrow={t('admin.management')} title={t('admin.events')} description={t('admin.eventsDescription')} count={filtered.length} />
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3"><span className="flex items-center gap-2 text-sm text-slate-500"><CalendarDays size={16} /> {t('admin.eventDirectory')}</span>
          <div className="flex flex-wrap gap-2"><select aria-label={t('admin.category')} value={category} onChange={event => { setCategory(event.target.value); setPage(1); }} className="!w-auto !rounded-lg !border-slate-200 !py-2 text-sm"><option value="all">{t('admin.allCategories')}</option>{categories.map(item => <option key={item} value={item}>{t(`cat.${item}`)}</option>)}</select>
            <select aria-label={t('admin.status')} value={status} onChange={event => { setStatus(event.target.value); setPage(1); }} className="!w-auto !rounded-lg !border-slate-200 !py-2 text-sm"><option value="all">{t('admin.allStatuses')}</option>{statuses.map(item => <option key={item} value={item}>{t(`status.${item}`)}</option>)}</select></div>
        </div>
        <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">{t('admin.events')}</th><th className="px-4 py-3">{t('admin.owner')}</th><th className="px-4 py-3">{t('admin.category')}</th><th className="px-4 py-3">{t('admin.status')}</th><th className="px-4 py-3">{t('admin.created')}</th><th className="px-4 py-3" /></tr></thead>
          <tbody className="divide-y divide-slate-100">{visible.map(event => <tr key={event._id} className="hover:bg-slate-50/70">
            <td className="max-w-56 truncate px-5 py-3 font-medium text-slate-800">{event.name}</td><td className="max-w-52 truncate px-4 py-3 text-slate-500">{event.ownerId?.email ?? t('admin.ownerUnavailable')}</td>
            <td className="px-4 py-3 text-slate-600">{t(`cat.${event.category}`)}</td><td className="px-4 py-3"><StatusBadge tone={event.status === 'active' ? 'green' : event.status === 'closing' ? 'amber' : 'slate'}>{t(`status.${event.status}`)}</StatusBadge></td>
            <td className="px-4 py-3 text-xs text-slate-500">{formatDate(event.createdAt, i18n.language, t)}</td><td className="px-4 py-3"><button disabled={pending} onClick={() => void onAction(t('admin.confirmDeleteEvent', { name: event.name }), `/admin/events/${event._id}`, 'DELETE')}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">{t('admin.delete')}</button></td>
          </tr>)}
          {!visible.length && <tr><td colSpan={6}><EmptyState title={query ? t('admin.noMatchingEvents') : t('admin.noEventsToShow')} description={query ? t('admin.tryEventFilters') : t('admin.eventsWillAppear')} /></td></tr>}</tbody>
        </table></div>
        <div className="divide-y divide-slate-100 md:hidden">
          {visible.map(event => <article key={event._id} className="space-y-3 p-4">
            <div><h3 className="break-words font-semibold text-slate-800">{event.name}</h3><p className="break-all text-xs text-slate-500">{event.ownerId?.email ?? t('admin.ownerUnavailable')}</p></div>
            <div className="flex flex-wrap items-center gap-2"><StatusBadge tone={event.status === 'active' ? 'green' : event.status === 'closing' ? 'amber' : 'slate'}>{t(`status.${event.status}`)}</StatusBadge><span className="text-sm text-slate-600">{t(`cat.${event.category}`)}</span></div>
            <div className="flex items-center justify-between gap-3 text-xs text-slate-500"><span>{t('admin.created')}: {formatDate(event.createdAt, i18n.language, t)}</span><button disabled={pending} onClick={() => void onAction(t('admin.confirmDeleteEvent', { name: event.name }), `/admin/events/${event._id}`, 'DELETE')} className="min-h-11 rounded-lg px-3 font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">{t('admin.delete')}</button></div>
          </article>)}
          {!visible.length && <EmptyState title={query ? t('admin.noMatchingEvents') : t('admin.noEventsToShow')} description={query ? t('admin.tryEventFilters') : t('admin.eventsWillAppear')} />}
        </div>
        <Pagination page={currentPage} pages={pages} total={filtered.length} onPage={setPage} />
      </section>
    </>
  );
}

function ActivityPage({ activity, query }: { activity: AdminActivity[]; query: string }) {
  const { t } = useTranslation();
  const filtered = activity.filter(item => `${formatActivityAction(item.action, t)} ${item.action} ${item.userId?.name ?? ''} ${item.userId?.email ?? ''}`.toLocaleLowerCase().includes(query));
  return (
    <>
      <PageHeading eyebrow={t('admin.auditTrail')} title={t('admin.activity')} description={t('admin.activityDescription')} count={filtered.length} />
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4"><Activity size={17} className="text-indigo-600" /><h3 className="font-semibold text-slate-900">{t('admin.recentTimeline')}</h3><span className="ml-auto text-xs text-slate-400">{t('admin.mostRecentFirst')}</span></div>
        {filtered.length ? <div className="divide-y divide-slate-100">{filtered.map(item => <ActivityRow key={item._id} item={item} />)}</div>
          : <EmptyState title={query ? t('admin.noMatchingActivity') : t('admin.noActivityRecorded')} description={query ? t('admin.trySearchPhrase') : t('admin.activityRecordedLater')} />}
      </section>
    </>
  );
}

type SupportTicket = {
  _id: string; category: string; subject: string; message: string;
  status: 'open' | 'in_progress' | 'resolved'; createdAt: string;
  userId?: { name?: string; email?: string } | null;
  eventId?: { name?: string } | null;
};
function SupportPage({ query }: { query: string }) {
  const { t, i18n } = useTranslation();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const load = async () => {
    setLoading(true); setError(false);
    try { setTickets(await api<SupportTicket[]>('/admin/support')); }
    catch { setError(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const filtered = tickets.filter(ticket => `${ticket.subject} ${ticket.message} ${ticket.userId?.name ?? ''} ${ticket.userId?.email ?? ''} ${ticket.eventId?.name ?? ''}`.toLocaleLowerCase().includes(query));
  const updateStatus = async (ticket: SupportTicket, status: SupportTicket['status']) => {
    try {
      const updated = await api<SupportTicket>(`/admin/support/${ticket._id}`, 'PATCH', { status });
      setTickets(current => current.map(item => item._id === ticket._id ? { ...item, status: updated.status } : item));
    } catch { setError(true); }
  };
  const date = (value: string) => new Date(value).toLocaleString(`${i18n.language}-IN`, { dateStyle: 'medium', timeStyle: 'short' });
  const statusTone = (status: SupportTicket['status']): 'green' | 'amber' | 'red' => status === 'resolved' ? 'green' : status === 'in_progress' ? 'amber' : 'red';
  return <>
    <PageHeading eyebrow={t('admin.management')} title={t('admin.support')} description={t('admin.supportDescription')} count={filtered.length} />
    {error && <div role="alert" className="mb-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{t('admin.requestFailed')}</span><button onClick={() => void load()} className="font-semibold underline">{t('admin.tryAgain')}</button></div>}
    {loading ? <div className="h-52 animate-pulse rounded-2xl bg-slate-200" /> : filtered.length ? <div className="space-y-3">{filtered.map(ticket => <article key={ticket._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="break-words font-semibold text-slate-900">{ticket.subject}</h3><StatusBadge tone={statusTone(ticket.status)}>{t(`helpCenter.status.${ticket.status}`)}</StatusBadge></div><p className="mt-1 text-xs text-slate-500">{ticket.userId?.name ?? t('admin.unknownUser')} · {ticket.userId?.email ?? ''} · {date(ticket.createdAt)}</p>{ticket.eventId?.name && <p className="mt-1 text-xs font-medium text-teal-700">{t('helpCenter.relatedEvent')}: {ticket.eventId.name}</p>}</div><label className="text-xs font-semibold text-slate-500">{t('admin.ticketStatus')}<select value={ticket.status} onChange={e => void updateStatus(ticket, e.target.value as SupportTicket['status'])} className="mt-1 block min-h-10 rounded-lg border-slate-200 text-sm text-slate-700"><option value="open">{t('helpCenter.status.open')}</option><option value="in_progress">{t('helpCenter.status.in_progress')}</option><option value="resolved">{t('helpCenter.status.resolved')}</option></select></label></div><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{ticket.message}</p><p className="mt-3 text-xs font-medium text-slate-400">{t(`helpCenter.category.${ticket.category}`)}</p></article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center text-sm text-slate-500">{t(query ? 'helpCenter.noResults' : 'admin.noSupportRequests')}</div>}
  </>;
}

function ActivityRow({ item }: { item: AdminActivity }) {
  const { t, i18n } = useTranslation();
  const action = formatActivityAction(item.action, t);
  return (
    <article className="flex gap-4 px-5 py-4">
      <span className="relative mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600"><Activity size={16} /></span>
      <div className="min-w-0 flex-1"><p className="text-sm text-slate-800"><span className="font-semibold">{item.userId?.name ?? t('admin.deletedAccount')}</span><span className="text-slate-500"> {action}</span></p><p className="mt-1 truncate text-xs text-slate-500">{item.userId?.email ?? t('admin.accountUnavailable')}</p></div>
      <time className="shrink-0 pt-1 text-xs text-slate-400">{formatDate(item.at, i18n.language, t)}</time>
    </article>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="px-5 py-12 text-center"><div className="mx-auto flex size-10 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Search size={17} /></div><h3 className="mt-3 text-sm font-semibold text-slate-800">{title}</h3><p className="mt-1 text-sm text-slate-500">{description}</p></div>;
}
