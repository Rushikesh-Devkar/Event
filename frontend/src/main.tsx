import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, CalendarDays, CircleHelp, LayoutDashboard, Menu, Moon, Sun, Users, X } from 'lucide-react';
import i18n from './i18n';
import './index.css';
import { useTheme } from './theme';
import { api, refresh } from './api';
import TypePage from './TypePage';
import Landing from './Landing';
import AuthPage from './AuthPage';
import EventPage from './EventPage';
import Events from './Events';
import DesignFrames from './DesignFrames';
import HelpCenter from './HelpCenter';

const Admin = lazy(() => import('./Admin'));
const Dashboard = lazy(() => import('./Dashboard'));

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
  const { dark, toggleTheme } = useTheme();
  const location = useLocation();
  const isLandingPage = location.pathname === '/';
  const activeEventTab = new URLSearchParams(location.search).get('tab');
  const ledgerHub = location.pathname === '/my-events' && activeEventTab === 'ledger';
  const teamHub = location.pathname === '/my-events' && activeEventTab === 'team';
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useEffect(() => setMobileNavOpen(false), [location.pathname]);
  if (location.pathname.startsWith('/admin')) {
    return user?.isAdmin ? <Suspense fallback={<p className="p-6 text-sm text-slate-500">{t('admin.adminConsole')}…</p>}><Admin onLogout={onLogout} onLanguageChange={changeLanguage} user={user} /></Suspense> : <Navigate to="/" replace />;
  }
  return (
      <div className={user && !isLandingPage ? 'min-h-screen md:flex' : 'min-h-screen'}>
        {user && !isLandingPage && <aside className="hidden bg-gradient-to-b from-ink to-slate-900 p-3 text-slate-300 md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:items-stretch print:hidden">
          <Link to="/" className="mr-2 flex items-center text-white md:mb-6" aria-label="EventKhata"><img src="/eventkhata-logo-light.svg" alt="EventKhata" className="h-11 w-auto max-w-[190px]" /></Link>
          <NavLink to="/overview" end className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 ${isActive ? 'bg-accent font-medium text-white shadow-lg' : 'hover:bg-white/10'}`}><span className="flex size-8 items-center justify-center rounded-lg bg-white/10"><LayoutDashboard size={17} /></span>{t('overview')}</NavLink>
          <NavLink to="/my-events" className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 ${(isActive && !ledgerHub && !teamHub) || (location.pathname.startsWith('/events/') && !['team', 'ledger'].includes(activeEventTab ?? '')) ? 'bg-accent font-medium text-white shadow-lg' : 'hover:bg-white/10'}`}><span className="flex size-8 items-center justify-center rounded-lg bg-white/10"><CalendarDays size={17} /></span>{t('myEvents')}</NavLink>
          <NavLink to={location.pathname.startsWith('/events/') ? `${location.pathname}?tab=ledger` : '/my-events?tab=ledger'} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 ${ledgerHub || (location.pathname.startsWith('/events/') && activeEventTab === 'ledger') ? 'bg-accent font-medium text-white shadow-lg' : 'hover:bg-white/10'}`}><span className="flex size-8 items-center justify-center rounded-lg bg-white/10"><BookOpen size={17} /></span>{t('ledger')}</NavLink>
          <NavLink to={location.pathname.startsWith('/events/') ? `${location.pathname}?tab=team` : '/my-events?tab=team'} className={() => `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 ${teamHub || (location.pathname.startsWith('/events/') && activeEventTab === 'team') ? 'bg-accent font-medium text-white shadow-lg' : 'hover:bg-white/10'}`}><span className="flex size-8 items-center justify-center rounded-lg bg-white/10"><Users size={17} /></span>{t('eventUi.membersAndRoles')}</NavLink>
          <NavLink to="/help" className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 ${isActive ? 'bg-accent font-medium text-white shadow-lg' : 'hover:bg-white/10'}`}><span className="flex size-8 items-center justify-center rounded-lg bg-white/10"><CircleHelp size={17}/></span>{t('eventUi.help')}</NavLink>
          {user.isAdmin && <NavLink to="/admin" className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 ${isActive ? 'bg-accent font-medium text-white shadow-lg' : 'hover:bg-white/10'}`}><span className="flex size-8 items-center justify-center rounded-lg bg-white/10">🛡️</span>Admin</NavLink>}
          <button
            type="button"
            role="switch"
            aria-checked={dark}
            aria-label={t(dark ? 'lightMode' : 'nightMode')}
            onClick={toggleTheme}
            className="mt-auto mb-2 flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-white/10"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
              {dark ? <Sun size={17} className="text-amber-300" /> : <Moon size={17} className="text-sky-200" />}
            </span>
            <span className="flex-1 text-sm font-medium">{t(dark ? 'lightMode' : 'nightMode')}</span>
            <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${dark ? 'bg-accent' : 'bg-white/20'}`} aria-hidden="true">
              <span className={`inline-block size-4 rounded-full bg-white shadow transition-transform ${dark ? 'translate-x-6' : 'translate-x-1'}`} />
            </span>
          </button>
          <button className="min-h-11 rounded-xl border border-white/20 px-3 py-2" onClick={onLogout}>⎋ {t('logout')}</button>
        </aside>}
        <div className="min-w-0 flex-1">
          {!['/login', '/register'].includes(location.pathname) && <header className="sticky top-0 z-30 flex h-16 flex-nowrap items-center justify-end gap-2 border-b border-slate-200 bg-white px-3 py-2 shadow-sm print:hidden md:h-auto md:flex-wrap md:gap-3 md:px-4 md:py-3">
            <Link to="/" className={`mr-auto flex min-w-0 items-center ${user && !isLandingPage ? 'md:hidden' : ''}`} aria-label="EventKhata"><img src={dark ? '/eventkhata-logo-light.svg' : '/eventkhata-logo.svg'} alt="EventKhata" className="h-9 w-auto max-w-[150px]" /></Link>
            {isLandingPage && <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 md:flex" aria-label={t('landing.footerNavigation')}>
              <a href="#features" className="text-sm font-medium text-slate-700 hover:text-accent">{t('landing.navFeatures')}</a>
              <a href="#events" className="text-sm font-medium text-slate-700 hover:text-accent">{t('landing.navEvents')}</a>
              <a href="#how-it-works" className="text-sm font-medium text-slate-700 hover:text-accent">{t('landing.navHow')}</a>
            </nav>}
            <label className="flex shrink-0 items-center"><select aria-label={t('language')} className="!h-9 !min-h-9 !w-[94px] !max-w-[94px] !rounded-full !py-1 !pl-2 !pr-5 text-xs md:!h-auto md:!min-h-[44px] md:!w-auto md:!max-w-none md:!px-3 md:!py-2 md:text-sm" value={i18n.language} onChange={e => changeLanguage(e.target.value)}>
              <option value="mr">मराठी</option><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
            {user ? <span className="flex max-w-10 items-center gap-2 truncate rounded-full bg-slate-100 py-1 pl-1 pr-1 md:max-w-48 md:pr-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-teal-100 font-bold text-teal-800">{user.name[0]}</span><span className="hidden truncate md:inline">{user.name}</span></span>
              : <><Link to="/login" className="hidden md:inline-flex">{t('login')}</Link><Link to="/register" className="btn hidden !min-h-11 md:inline-flex">{t('register')}</Link></>}
            <button type="button" className="flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 md:hidden" aria-label={t(mobileNavOpen ? 'admin.closeNavigation' : 'admin.openNavigation')} aria-expanded={mobileNavOpen} aria-controls="mobile-navigation" onClick={() => setMobileNavOpen(open => !open)}>
              {mobileNavOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </header>}
          {mobileNavOpen && <button aria-label={t('admin.closeOverlay')} className="fixed inset-0 z-40 bg-slate-950/40 md:hidden" onClick={() => setMobileNavOpen(false)} />}
          <aside id="mobile-navigation" className={`fixed inset-y-0 left-0 z-50 flex w-[min(84vw,300px)] flex-col bg-gradient-to-b from-ink to-slate-900 p-4 text-slate-200 shadow-2xl transition-transform duration-200 md:hidden ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full'}`} aria-hidden={!mobileNavOpen}>
            <div className="mb-6 flex h-12 items-center justify-between border-b border-white/10 pb-3">
              <img src="/eventkhata-logo-light.svg" alt="EventKhata" className="h-9 w-auto max-w-[190px]" />
              <button type="button" className="flex size-11 items-center justify-center rounded-lg hover:bg-white/10" aria-label={t('admin.closeNavigation')} onClick={() => setMobileNavOpen(false)}><X size={20} /></button>
            </div>
            <nav className="flex flex-1 flex-col gap-1" aria-label={t('landing.footerNavigation')}>
              {user ? <>
                <NavLink to="/overview" end onClick={() => setMobileNavOpen(false)} className={({ isActive }) => `min-h-11 rounded-lg px-3 py-2 ${isActive ? 'bg-accent font-medium text-white' : 'hover:bg-white/10'}`}>{t('overview')}</NavLink>
                <NavLink to="/my-events" end onClick={() => setMobileNavOpen(false)} className={({ isActive }) => `min-h-11 rounded-lg px-3 py-2 ${isActive ? 'bg-accent font-medium text-white' : 'hover:bg-white/10'}`}>{t('myEvents')}</NavLink>
                {user.isAdmin && <NavLink to="/admin" onClick={() => setMobileNavOpen(false)} className="min-h-11 rounded-lg px-3 py-2 hover:bg-white/10">Admin</NavLink>}
                <NavLink to="/help" onClick={() => setMobileNavOpen(false)} className={({ isActive }) => `min-h-11 rounded-lg px-3 py-2 ${isActive ? 'bg-accent font-medium text-white' : 'hover:bg-white/10'}`}>{t('eventUi.help')}</NavLink>
                <button
                  type="button"
                  role="switch"
                  aria-checked={dark}
                  aria-label={t(dark ? 'lightMode' : 'nightMode')}
                  onClick={toggleTheme}
                  className="mt-auto mb-2 flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-white/10"
                >
                  {dark ? <Sun size={18} className="text-amber-300" /> : <Moon size={18} className="text-sky-200" />}
                  <span className="flex-1 text-sm font-medium">{t(dark ? 'lightMode' : 'nightMode')}</span>
                  <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${dark ? 'bg-accent' : 'bg-white/20'}`} aria-hidden="true">
                    <span className={`inline-block size-4 rounded-full bg-white shadow transition-transform ${dark ? 'translate-x-6' : 'translate-x-1'}`} />
                  </span>
                </button>
                <button className="min-h-11 rounded-lg border border-white/20 px-3 py-2 text-left" onClick={() => { setMobileNavOpen(false); void onLogout(); }}>⎋ {t('logout')}</button>
              </> : <>
                <Link to="/#features" onClick={() => setMobileNavOpen(false)} className="min-h-11 rounded-lg px-3 py-2 hover:bg-white/10">{t('landing.navFeatures')}</Link>
                <Link to="/#events" onClick={() => setMobileNavOpen(false)} className="min-h-11 rounded-lg px-3 py-2 hover:bg-white/10">{t('landing.navEvents')}</Link>
                <Link to="/#how-it-works" onClick={() => setMobileNavOpen(false)} className="min-h-11 rounded-lg px-3 py-2 hover:bg-white/10">{t('landing.navHow')}</Link>
                <button
                  type="button"
                  role="switch"
                  aria-checked={dark}
                  aria-label={t(dark ? 'lightMode' : 'nightMode')}
                  onClick={toggleTheme}
                  className="mt-2 flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-white/10"
                >
                  {dark ? <Sun size={18} className="text-amber-300" /> : <Moon size={18} className="text-sky-200" />}
                  <span className="flex-1 text-sm font-medium">{t(dark ? 'lightMode' : 'nightMode')}</span>
                  <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${dark ? 'bg-accent' : 'bg-white/20'}`} aria-hidden="true">
                    <span className={`inline-block size-4 rounded-full bg-white shadow transition-transform ${dark ? 'translate-x-6' : 'translate-x-1'}`} />
                  </span>
                </button>
                {user
                  ? <Link to="/overview" onClick={() => setMobileNavOpen(false)} className="mt-3 min-h-11 rounded-lg px-3 py-2 hover:bg-white/10">{t('overview')}</Link>
                  : <>
                    <Link to="/login" onClick={() => setMobileNavOpen(false)} className="mt-3 min-h-11 rounded-lg px-3 py-2 hover:bg-white/10">{t('login')}</Link>
                    <Link to="/register" onClick={() => setMobileNavOpen(false)} className={`min-h-11 rounded-lg px-3 py-2 font-semibold ${location.pathname === '/register' ? 'bg-accent text-white' : 'text-slate-200 hover:bg-white/10'}`}>{t('landing.startFree')}</Link>
                  </>}
              </>}
            </nav>
          </aside>
          <main className={['/login', '/register'].includes(location.pathname) ? 'w-full' : user && location.pathname.startsWith('/events/') ? 'w-full p-0 pb-20 md:p-0' : user && ['/overview', '/help'].includes(location.pathname) ? 'w-full p-3 pb-24 sm:p-5 sm:pb-24 md:p-6' : location.pathname === '/' ? 'w-full p-4' : 'mx-auto w-full max-w-5xl p-4'}>
        <Routes>
          <Route path="/" element={<Landing loggedIn={!!user} />} />
          <Route path="/my-events" element={user ? <Events /> : <Navigate to="/login" />} />
          <Route path="/overview" element={user ? <Suspense fallback={<p className="p-2 text-sm text-slate-500">{t('loading')}</p>}><Dashboard userId={user.email} /></Suspense> : <Navigate to="/login" />} />
          <Route path="/help" element={user ? <HelpCenter /> : <Navigate to="/login" />} />
          <Route path="/events/:id" element={user ? <EventPage /> : <Navigate to="/login" />} />
          <Route path="/design-frames" element={<DesignFrames />} />
          <Route path="/types/:key" element={<TypePage loggedIn={!!user} />} />
          <Route path="/login" element={user ? <Navigate to={user.isAdmin ? '/admin' : '/overview'} replace /> : <AuthPage key="login" onDone={onAuthDone} onLanguageChange={changeLanguage} />} />
          <Route path="/register" element={user ? <Navigate to="/" /> : <AuthPage key="register" isRegister onDone={onAuthDone} onLanguageChange={changeLanguage} />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
          </main>
          {user && !isLandingPage && !['/login', '/register'].includes(location.pathname) && <nav aria-label={t('dashboard.mobileNavigation')} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-700 bg-[#142a2d] px-1 pt-1 pb-[max(0.3rem,env(safe-area-inset-bottom))] text-slate-300 shadow-[0_-4px_18px_rgba(15,23,42,0.08)] md:hidden print:hidden">
            <NavLink to="/overview" end className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold ${isActive ? 'bg-teal-100 text-accent' : ''}`}><LayoutDashboard size={19} />{t('overview')}</NavLink>
            <NavLink to="/my-events" className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold ${(isActive && !ledgerHub && !teamHub) || (location.pathname.startsWith('/events/') && !['team', 'ledger'].includes(activeEventTab ?? '')) ? 'bg-teal-100 text-accent' : ''}`}><CalendarDays size={19} />{t('myEvents')}</NavLink>
            <NavLink to={location.pathname.startsWith('/events/') ? `${location.pathname}?tab=ledger` : '/my-events?tab=ledger'} className={() => `flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold ${ledgerHub || (location.pathname.startsWith('/events/') && activeEventTab === 'ledger') ? 'bg-teal-100 text-accent' : ''}`}><BookOpen size={19} />{t('ledger')}</NavLink>
            <NavLink to={location.pathname.startsWith('/events/') ? `${location.pathname}?tab=team` : '/my-events?tab=team'} className={() => `flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[9px] font-semibold ${teamHub || (location.pathname.startsWith('/events/') && activeEventTab === 'team') ? 'bg-teal-100 text-accent' : ''}`}><Users size={19} />{t('eventUi.membersAndRoles')}</NavLink>
            <NavLink to="/help" className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold ${isActive ? 'bg-teal-100 text-accent' : ''}`}><CircleHelp size={19} />{t('eventUi.help')}</NavLink>
          </nav>}
        </div>
      </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
