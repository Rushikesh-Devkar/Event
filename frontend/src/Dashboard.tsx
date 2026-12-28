import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from './api';
import { Overview } from './Money';

export default function Dashboard() {
  const { t } = useTranslation();
  const [events, setEvents] = useState<any[]>();
  const [id, setId] = useState('');
  const [data, setData] = useState<any>();
  const [error, setError] = useState(false);
  useEffect(() => { api('/events').then(list => { setEvents(list); setId(list[0]?._id ?? ''); }).catch(() => setError(true)); }, []);
  useEffect(() => {
    if (!id) return;
    let current = true;
    setData(undefined); setError(false);
    api(`/events/${id}/entries`).then(d => current && setData(d)).catch(e => current && (e.code === 'FORBIDDEN' ? setData({ summary: null }) : setError(true)));
    return () => { current = false; };
  }, [id]);
  if (error) return <p role="alert">{t('errors.UNKNOWN')}</p>;
  if (!events) return <p>{t('loading')}</p>;
  if (!events.length) return <Link className="panel block" to="/">{t('noEvents')}</Link>;
  const event = events.find(e => e._id === id);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('overview')}</h1>
        <select aria-label={t('myEvents')} className="!w-auto" value={id} onChange={e => setId(e.target.value)}>{events.map(e => <option key={e._id} value={e._id}>{e.name}</option>)}</select>
      </div>
      {!data ? <p>{t('loading')}</p> : data.summary ? <Overview entries={data.entries} summary={data.summary} target={event?.target} /> : <p className="panel">{t('errors.FORBIDDEN')}</p>}
    </div>
  );
}
