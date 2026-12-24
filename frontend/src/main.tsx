import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from './i18n';
import './index.css';
import { api, refresh } from './api';
import TypePage from './TypePage';
import Landing from './Landing';
import AuthPage from './AuthPage';
import EventPage from './EventPage';
import Events from './Events';

function App() {
  const { t } = useTranslation();
  const [user, setUser] = useState<{ name: string; language: string } | null>();
  const load = async () => { const u = await api('/auth/me'); await i18n.changeLanguage(u.language); setUser(u); };
  useEffect(() => { refresh().then(ok => ok ? load() : setUser(null)).catch(() => setUser(null)); }, []);
  const changeLanguage = async (language: string) => {
    await i18n.changeLanguage(language);
    if (user) await api('/auth/me', 'PATCH', { language }).catch(() => alert(t('errors.UNKNOWN')));
  };
  if (user === undefined) return <p className="p-6">{t('loading')}</p>;
  return (
    <BrowserRouter>
      <header className="print:hidden flex flex-wrap items-center gap-3 bg-ink px-4 py-3 text-white">
        <Link to="/" className="mr-auto text-lg font-bold">📒 EVENT KHATA</Link>
        <select aria-label={t('language')} className="!w-auto text-ink" value={i18n.language} onChange={e => changeLanguage(e.target.value)}>
          <option value="mr">मराठी</option><option value="en">English</option><option value="hi">हिन्दी</option>
        </select>
        {user && <button onClick={async () => { await api('/auth/logout', 'POST'); setUser(null); }}>{t('logout')}</button>}
      </header>
      <main className="mx-auto max-w-5xl p-4">
        <Routes>
          <Route path="/" element={user ? <Events /> : <Landing />} />
          <Route path="/events/:id" element={user ? <EventPage /> : <Navigate to="/login" />} />
          <Route path="/types/:key" element={<TypePage loggedIn={!!user} />} />
          <Route path="/login" element={user ? <Navigate to="/" /> : <AuthPage key="login" onDone={load} />} />
          <Route path="/register" element={user ? <Navigate to="/" /> : <AuthPage key="register" isRegister onDone={load} />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
