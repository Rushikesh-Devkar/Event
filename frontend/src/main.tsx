import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18n from './i18n';
import './index.css';
import { api, refresh } from './api';
import TypePage from './TypePage';
import Landing from './Landing';
import AuthPage from './AuthPage';
import EventPage from './EventPage';
import Dashboard from './Dashboard';
import Events from './Events';

const Admin = lazy(() => import('./Admin'));

function App() {
  const { t } = useTranslation();
  const [user, setUser] = useState<{ name: string; email: string; language: string; isAdmin?: boolean } | null>();
  const load = async () => { const u = await api('/auth/me'); await i18n.changeLanguage(u.language); setUser(u); };
  useEffect(() => { refresh().then(ok => ok ? load() : setUser(null)).catch(() => setUser(null)); }, []);
  useEffect(() => {
    if (!user) return;
    const ping = () => { if (!document.hidden) api('/ping', 'POST').catch(() => {}); };
    ping(); const timer = setInterval(ping, 60_000);
    return () => clearInterval(timer);
  }, [!!user]);
  const changeLanguage = async (language: string) => {
    await i18n.changeLanguage(language);
    if (user) await api('/auth/me', 'PATCH', { language }).catch(() => alert(t('errors.UNKNOWN')));
  };
  const logout = async () => { await api('/auth/logout', 'POST'); setUser(null); };
  if (user === undefined) return <p className="p-6">{t('loading')}</p>;
  return (
    <BrowserRouter>
      <AppContent user={user} changeLanguage={changeLanguage} onLogout={logout} onAuthDone={load} />
    </BrowserRouter>
  );
}

function AppContent({ user, changeLanguage, onLogout, onAuthDone }: {
  user: { name: string; email: string; language: string; isAdmin?: boolean } | null;
  changeLanguage: (language: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onAuthDone: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const location = useLocation();
  if (location.pathname.startsWith('/admin')) {
    return user?.isAdmin ? <Suspense fallback={<p className="p-6 text-sm text-slate-500">{t('admin.adminConsole')}…</p>}><Admin onLogout={onLogout} onLanguageChange={changeLanguage} user={user} /></Suspense> : <Navigate to="/" replace />;
  }
  return (
      <div className={user ? 'min-h-screen md:flex' : 'min-h-screen'}>
        {user && <aside className="flex items-center gap-2 overflow-x-auto bg-gradient-to-b from-ink to-slate-900 p-3 text-slate-300 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:flex-col md:items-stretch print:hidden">
          <Link to="/" className="mr-2 flex items-center text-white md:mb-6" aria-label="EventKhata"><img src="/eventkhata-logo.svg" alt="EventKhata" className="h-11 w-auto max-w-[190px] rounded-lg bg-white p-1" /></Link>
          {[['/overview', '📊', t('overview')], ['/', '📅', t('myEvents')], ...(user.isAdmin ? [['/admin', '🛡️', 'Admin']] : [])].map(([to, icon, label]) =>
            <NavLink key={to} to={to} end className={({ isActive }) => `flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 ${isActive ? 'bg-accent font-medium text-white shadow-lg' : 'hover:bg-white/10'}`}><span className="flex size-8 items-center justify-center rounded-lg bg-white/10">{icon}</span>{label}</NavLink>)}
          <button className="shrink-0 rounded-xl border border-white/20 px-3 py-2 md:mt-auto" onClick={onLogout}>⎋ {t('logout')}</button>
        </aside>}
        <div className="min-w-0 flex-1">
          {!['/login', '/register'].includes(location.pathname) && <header className="sticky top-0 z-10 flex flex-wrap items-center justify-end gap-3 border-b border-slate-200 bg-white px-4 py-3 shadow-sm print:hidden">
            {!user && <Link to="/" className="mr-auto" aria-label="EventKhata"><img src="/eventkhata-logo.svg" alt="EventKhata" className="h-9 w-auto" /></Link>}
            {!user && location.pathname === '/' && <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 md:flex" aria-label={t('landing.footerNavigation')}>
              <a href="#features" className="text-sm font-medium text-slate-700 hover:text-accent">{t('landing.navFeatures')}</a>
              <a href="#events" className="text-sm font-medium text-slate-700 hover:text-accent">{t('landing.navEvents')}</a>
              <a href="#how-it-works" className="text-sm font-medium text-slate-700 hover:text-accent">{t('landing.navHow')}</a>
            </nav>}
            <label className="flex items-center gap-1">🌐<select aria-label={t('language')} className="!w-auto !rounded-full" value={i18n.language} onChange={e => changeLanguage(e.target.value)}>
              <option value="mr">मराठी</option><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
            {user ? <span className="flex items-center gap-2 rounded-full bg-slate-100 py-1 pl-1 pr-3"><span className="flex size-8 items-center justify-center rounded-full bg-accent font-bold text-white">{user.name[0]}</span>{user.name}</span>
              : <><Link to="/login">{t('login')}</Link><Link to="/register" className="btn">{t('register')}</Link></>}
          </header>}
          <main className={['/login', '/register'].includes(location.pathname) ? 'w-full' : location.pathname === '/' ? 'w-full p-4' : 'mx-auto w-full max-w-5xl p-4'}>
        <Routes>
          <Route path="/" element={user ? <Events /> : <Landing />} />
          <Route path="/overview" element={user ? <Dashboard /> : <Navigate to="/login" />} />
          <Route path="/events/:id" element={user ? <EventPage /> : <Navigate to="/login" />} />
          <Route path="/types/:key" element={<TypePage loggedIn={!!user} />} />
          <Route path="/login" element={user ? <Navigate to={user.isAdmin ? '/admin' : '/'} /> : <AuthPage key="login" onDone={onAuthDone} onLanguageChange={changeLanguage} />} />
          <Route path="/register" element={user ? <Navigate to="/" /> : <AuthPage key="register" isRegister onDone={onAuthDone} onLanguageChange={changeLanguage} />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
          </main>
        </div>
      </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
