import { useEffect, useState } from 'react';
import { api } from './api';

export default function Admin() {
  const [data, setData] = useState<any>();
  const [tab, setTab] = useState('users');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const load = () => api('/admin/overview').then(setData).catch(e => setError(e.code));
  useEffect(() => { load(); }, []);
  const act = (question: string, path: string, method: string, body?: unknown) => {
    if (!confirm(question)) return;
    setError('');
    api(path, method, body).then(load).catch(e => setError(e.code === 'HAS_EVENTS' ? 'Delete this user\'s events first, or deactivate the user.' : e.code));
  };
  if (!data) return <p>{error || 'Loading…'}</p>;
  const users = data.users as any[];
  const match = (s: string) => s.toLowerCase().includes(query.toLowerCase());
  const date = (d?: string) => d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  const hours = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`;
  const stats = [['Total users', users.length], ['Used today', users.filter(u => u.today).length], ['Used in 7 days', users.filter(u => u.week).length],
    ['Registered, not using', users.filter(u => !u.isAdmin && !u.events && !u.entries).length], ['Events', data.events.length], ['Deactivated', users.filter(u => !u.active).length]];
  const table = (heads: string[], rows: React.ReactNode) => <div className="panel overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm"><thead><tr className="text-slate-500">{heads.map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{rows}</tbody></table></div>;
  const td = (v: React.ReactNode, i: number) => <td key={i} className="p-2">{v}</td>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">🛡️ Admin panel</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{stats.map(([l, v]) => <div key={l} className="panel border-l-4 border-l-accent"><p className="text-slate-500">{l}</p><p className="text-3xl font-bold">{v}</p></div>)}</div>
      <div className="flex flex-wrap gap-2">
        {['users', 'events', 'activity'].map(x => <button key={x} onClick={() => setTab(x)} className={`rounded-full px-4 py-2 capitalize ${tab === x ? 'bg-accent text-white' : 'bg-white'}`}>{x}</button>)}
        <input className="!w-60" placeholder="Search name or email" value={query} onChange={e => setQuery(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {tab === 'users' && table(['User', 'Last login', 'Today', '7 days', 'Events', 'Entries', 'Cancelled', 'Actions'], users.filter(u => match(u.name + u.email)).map(u => <tr key={u._id} className="border-t border-slate-100">
        {[<>{u.name}{u.isAdmin && ' (admin)'}<br /><span className="text-slate-500">{u.email}</span></>, date(u.lastLogin), hours(u.today), hours(u.week), u.events, u.entries, <span className={u.cancelled >= 5 ? 'font-bold text-red-700' : ''}>{u.cancelled}</span>,
          u.isAdmin ? '—' : <span className="flex gap-3">
            <button className="text-amber-700" onClick={() => act(`${u.active ? 'Deactivate' : 'Activate'} ${u.email}?`, `/admin/users/${u._id}`, 'PATCH', { active: !u.active })}>{u.active ? 'Deactivate' : 'Activate'}</button>
            <button className="text-red-700" onClick={() => act(`Permanently delete ${u.email}?`, `/admin/users/${u._id}`, 'DELETE')}>Delete</button></span>].map(td)}
      </tr>))}
      {tab === 'events' && table(['Event', 'Owner', 'Type', 'Status', 'Created', 'Action'], data.events.filter((e: any) => match(e.name + e.ownerId?.email)).map((e: any) => <tr key={e._id} className="border-t border-slate-100">
        {[e.name, e.ownerId?.email, `${e.scope ?? 'community'} · ${e.category}`, e.status, date(e.createdAt),
          <button className="text-red-700" onClick={() => act(`Permanently delete "${e.name}" with all its entries? This cannot be undone.`, `/admin/events/${e._id}`, 'DELETE')}>Delete</button>].map(td)}
      </tr>))}
      {tab === 'activity' && table(['Time', 'User', 'Action'], data.activity.filter((a: any) => match(`${a.userId?.name} ${a.userId?.email}`)).map((a: any) => <tr key={a._id} className="border-t border-slate-100">{[date(a.at), a.userId?.email ?? 'deleted user', a.action].map(td)}</tr>))}
    </div>
  );
}
