import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import {
  Activity, CalendarDays, ChevronDown, LayoutDashboard, LogOut, Menu, MessageSquareText, Moon, PanelLeftClose,
  PanelLeftOpen, Search, Sun, Users, X,
} from 'lucide-react';
import { Megaphone } from 'lucide-react';
import { useTheme } from './theme';

type AdminShellProps = {
  title: string;
  name: string;
  email: string;
  search: string;
  onSearch: (value: string) => void;
  onLogout: () => Promise<void>;
  onLanguageChange: (language: string) => Promise<void>;
  children: ReactNode;
};

const navigation = [
  { to: '/admin', label: 'dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'users', icon: Users, end: false },
  { to: '/admin/events', label: 'events', icon: CalendarDays, end: false },
  { to: '/admin/activity', label: 'activity', icon: Activity, end: false },
  { to: '/admin/advertisement', label: 'advertisement', icon: Megaphone, end: false },
  { to: '/admin/support', label: 'support', icon: MessageSquareText, end: false },
];

export default function AdminShell({ title, name, email, search, onSearch, onLogout, onLanguageChange, children }: AdminShellProps) {
  const { i18n, t } = useTranslation();
  const { dark, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

  const sidebar = (mobile = false) => (
    <aside className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-800 bg-slate-950 text-slate-300 transition-[width,transform] duration-200 ${
      mobile ? `w-[min(84vw,280px)] lg:hidden ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}` :
        `hidden lg:flex ${collapsed ? 'w-[76px]' : 'w-64'}`
    }`}>
      <div className={`flex h-[72px] items-center border-b border-white/10 ${collapsed && !mobile ? 'justify-center px-3' : 'gap-3 px-5'}`}>
        {(!collapsed || mobile) ? (
          <img src="/eventkhata-logo-light.svg" alt="EventKhata" className="h-11 w-auto max-w-[205px]" />
        ) : (
          <img src="/eventkhata-icon.svg" alt="EventKhata" className="size-10 shrink-0 rounded-lg" />
        )}
        {mobile ? <button className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label={t('admin.closeNavigation')} onClick={() => setMobileOpen(false)}><X size={19} /></button> :
          <button className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label={t(collapsed ? 'admin.expandSidebar' : 'admin.collapseSidebar')} onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>}
      </div>
      <nav className="flex-1 space-y-1 px-3 py-6" aria-label={t('admin.adminConsole')}>
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={() => mobile && setMobileOpen(false)}
            title={collapsed && !mobile ? t(`admin.${label}`) : undefined}
            className={({ isActive }) => `flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
              isActive ? 'bg-indigo-500/15 text-indigo-300' : 'text-slate-400 hover:bg-white/5 hover:text-white'
            } ${collapsed && !mobile ? 'justify-center px-0' : ''}`}>
            <Icon size={19} strokeWidth={1.8} />{(!collapsed || mobile) && <span>{t(`admin.${label}`)}</span>}
          </NavLink>
        ))}
      </nav>
      <div className={`border-t border-white/10 p-4 ${collapsed && !mobile ? 'text-center' : ''}`}>
        {(!collapsed || mobile) && <p className="text-xs text-slate-500">{t('admin.accountManagement')}</p>}
        {(!collapsed || mobile) && <p className="mt-1 text-[11px] text-slate-600">EventKhata · Admin</p>}
        <button
          type="button"
          role="switch"
          aria-checked={dark}
          title={collapsed && !mobile ? t(dark ? 'lightMode' : 'nightMode') : undefined}
          aria-label={t(dark ? 'lightMode' : 'nightMode')}
          onClick={toggleTheme}
          className={`mt-3 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white ${collapsed && !mobile ? 'justify-center px-0' : ''}`}
        >
          {dark ? <Sun size={18} className="shrink-0 text-amber-300" /> : <Moon size={18} className="shrink-0 text-sky-200" />}
          {(!collapsed || mobile) && (
            <>
              <span className="flex-1 text-left">{t(dark ? 'lightMode' : 'nightMode')}</span>
              <span className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${dark ? 'bg-accent' : 'bg-white/20'}`} aria-hidden="true">
                <span className={`inline-block size-3.5 rounded-full bg-white shadow transition-transform ${dark ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
              </span>
            </>
          )}
        </button>
        <button type="button" title={collapsed && !mobile ? t('logout') : undefined} aria-label={t('logout')}
          onClick={async () => { setLogoutError(false); try { await onLogout(); } catch { setLogoutError(true); } }}
          className={`mt-2 flex min-h-11 w-full items-center gap-3 rounded-lg border border-white/10 px-3 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white ${collapsed && !mobile ? 'justify-center px-0' : ''}`}>
          <LogOut size={18} />{(!collapsed || mobile) && <span>{t('logout')}</span>}
        </button>
        {logoutError && (!collapsed || mobile) && <p role="alert" className="mt-2 text-xs text-red-400">{t('admin.logoutFailed')}</p>}
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {sidebar()}
      {sidebar(true)}
      {mobileOpen && <button aria-label={t('admin.closeOverlay')} className="fixed inset-0 z-40 bg-slate-950/45 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <div className={`min-h-screen transition-[padding] duration-200 ${collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-30 flex min-h-[72px] items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label={t('admin.openNavigation')} onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">{t('admin.workspace')}</p>
            <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900">{title}</h1>
          </div>
          <label className="relative hidden w-full max-w-xs sm:block">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input aria-label={t('admin.searchPage')} type="search" placeholder={t('admin.searchPage')} value={search} onChange={event => onSearch(event.target.value)}
              className="!h-10 !w-full !rounded-lg !border-slate-200 !bg-slate-50 !py-2 !pl-9 !pr-3 text-sm placeholder:text-slate-400 focus:!border-indigo-400 focus:!bg-white focus:!ring-2 focus:!ring-indigo-100" />
          </label>
          <label className="sr-only" htmlFor="admin-language">{t('language')}</label>
          <select id="admin-language" aria-label={t('language')} value={i18n.language}
            onChange={event => void onLanguageChange(event.target.value)}
            className="h-9 max-w-28 shrink-0 rounded-lg border border-slate-200 px-2 text-sm font-medium text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700">
            <option value="mr">मराठी</option><option value="hi">हिन्दी</option><option value="en">English</option>
          </select>
          <details className="group relative">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl p-1.5 hover:bg-slate-100">
              <span className="flex size-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">{initials || 'AD'}</span>
              <span className="hidden max-w-36 text-left sm:block"><span className="block truncate text-sm font-medium text-slate-800">{name}</span><span className="block truncate text-xs text-slate-500">{t('admin.administrator')}</span></span>
              <ChevronDown size={16} className="hidden text-slate-400 sm:block" />
            </summary>
            <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
              <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
              <p className="mt-0.5 truncate text-xs text-slate-500">{email}</p>
              <div className="my-3 border-t border-slate-100" />
              <button onClick={async () => { setLogoutError(false); try { await onLogout(); } catch { setLogoutError(true); } }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50">
                <LogOut size={16} /> {t('logout')}
              </button>
              {logoutError && <p role="alert" className="mt-2 text-xs text-red-600">{t('admin.logoutFailed')}</p>}
            </div>
          </details>
        </header>
        <label className="relative mx-4 mt-3 block sm:hidden">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input aria-label={t('admin.searchPage')} type="search" placeholder={t('admin.searchPage')} value={search} onChange={event => onSearch(event.target.value)}
            className="!h-10 !w-full !rounded-lg !border-slate-200 !bg-white !py-2 !pl-9 !pr-3 text-sm" />
        </label>
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
