import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Menu, X, Moon, Sun, Bell, ChevronDown, LogOut, LayoutDashboard, User, Building2, Globe } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useLang, LANGS } from '@/context/LanguageContext';
import { useNotifications } from '@/hooks/useNotifications';
import { getInitials, cn } from '@/lib/utils';
import Logo from '@/components/Logo';
import type { UserRole } from '@/lib/types';

export default function Navbar() {
  const { profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { lang, setLang, t, tx } = useLang();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  const candidateLinks = [
    { to: '/candidate/dashboard', label: 'Dashboard' },
    { to: '/jobs', label: 'Find Jobs' },
    { to: '/candidate/skills', label: 'Skills' },
    { to: '/courses', label: 'Courses' },
    { to: '/candidate/profile', label: 'My Profile' },
    { to: '/candidate/saved', label: 'Saved Jobs' },
    { to: '/candidate/applications', label: 'My Applications' },
    { to: '/candidate/settings', label: 'Settings' },
  ];
  const navLinks = profile?.role === 'candidate' ? candidateLinks : [
    { to: '/home', label: t('nav.home') },
    { to: '/jobs', label: t('nav.jobs') },
    { to: '/courses', label: t('nav.courses') },
    { to: '/schemes', label: t('nav.schemes') },
    { to: '/companies', label: t('nav.companies') },
    { to: '/about', label: t('nav.about') },
  ];

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const dashboardLink = getDashboardLink(profile?.role);

  return (
    <header className="sticky top-0 z-50 border-b border-gray-200/80 bg-gray-50/85 backdrop-blur-md dark:border-gray-800 dark:bg-gray-950/85">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Logo />
          <div className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={cn(
                  'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  location.pathname === link.to
                    ? 'bg-primary-50 text-primary-800 dark:bg-gray-800 dark:text-accent-400'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white'
                )}
              >
                {tx(link.label)}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800">
            <Globe className="h-4 w-4" />
            <span className="sr-only">Language</span>
            <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'hi' | 'kn')} className="cursor-pointer bg-transparent text-sm focus:outline-none dark:bg-gray-900">
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>

          <button
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            {theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
          </button>

          {profile && (
            <div className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label="Notifications"
                className="relative rounded-lg p-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-error-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && <NotificationDropdown />}
            </div>
          )}

          {profile ? (
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-800 text-xs font-bold text-white dark:bg-accent-500 dark:text-gray-950">
                  {getInitials(profile.name)}
                </div>
                <ChevronDown className="hidden sm:block h-4 w-4 text-gray-500" />
              </button>
              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-gray-200 bg-white py-2 shadow-lg dark:border-gray-700 dark:bg-gray-800">
                  <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{profile.name}</p>
                    <p className="text-xs text-gray-500 capitalize">{profile.role}</p>
                  </div>
                  <Link to={dashboardLink} className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700">
                    <LayoutDashboard className="h-4 w-4" /> {t('nav.dashboard')}
                  </Link>
                  {profile.role === 'candidate' && (
                    <>
                      <Link to="/candidate/applications" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700">My Applications</Link>
                      <Link to="/candidate/analysis" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700">My Analysis</Link>
                      <Link to="/candidate/recommendations" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700">Top Matches</Link>
                    </>
                  )}
                  {profile.role === 'candidate' && (
                    <Link to="/candidate/profile" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700">
                      <User className="h-4 w-4" /> My Profile
                    </Link>
                  )}
                  {profile.role === 'company' && (
                    <Link to="/company/profile" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700">
                      <Building2 className="h-4 w-4" /> Company Profile
                    </Link>
                  )}
                  {profile.role !== 'candidate' && (
                    <Link to="/settings" className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700">Account settings</Link>
                  )}
                  <button onClick={handleSignOut} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-error-600 hover:bg-error-50 dark:hover:bg-error-950">
                    <LogOut className="h-4 w-4" /> {t('nav.logout')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800">
                {t('nav.login')}
              </Link>
              <Link to="/register" className="btn-primary">
                {t('nav.register')}
              </Link>
            </div>
          )}

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Menu"
            aria-expanded={mobileOpen}
            className="lg:hidden rounded-lg p-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="lg:hidden border-t border-gray-200 bg-white px-4 py-3 space-y-1 dark:border-gray-700 dark:bg-gray-900">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={cn(
                'block rounded-lg px-3 py-2 text-sm font-medium',
                location.pathname === link.to
                  ? 'bg-primary-50 text-primary-800 dark:bg-gray-800 dark:text-accent-400'
                  : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
              )}
            >
              {tx(link.label)}
            </Link>
          ))}
          {profile && (
            <button onClick={handleSignOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-error-600 hover:bg-error-50 dark:hover:bg-error-950"><LogOut className="h-4 w-4" /> {t('nav.logout')}</button>
          )}
          {!profile && (
            <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
              <Link to="/login" className="btn-secondary flex-1">{t('nav.login')}</Link>
              <Link to="/register" className="btn-primary flex-1">{t('nav.register')}</Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

function getDashboardLink(role?: UserRole): string {
  switch (role) {
    case 'candidate': return '/candidate/dashboard';
    case 'company': return '/company/dashboard';
    case 'trainer': return '/trainer/dashboard';
    case 'admin': return '/admin/dashboard';
    default: return '/';
  }
}

function NotificationDropdown() {
  const { notifications, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();

  return (
    <div className="absolute right-0 mt-2 w-80 rounded-xl border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800">
      <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-gray-700">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Notifications</h3>
        {notifications.length > 0 && (
          <button onClick={markAllRead} className="text-xs text-primary-600 hover:underline">Mark all read</button>
        )}
      </div>
      <div className="max-h-80 overflow-y-auto">
        {notifications.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-gray-500">No notifications yet</p>
        ) : (
          notifications.slice(0, 10).map((n) => (
            <button
              key={n.id}
              onClick={() => {
                markRead(n.id);
                navigate('/notifications');
              }}
              className={cn(
                'block w-full text-left px-4 py-3 border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/50',
                !n.is_read && 'bg-primary-50/50 dark:bg-primary-950/30'
              )}
            >
              <p className="text-sm font-medium text-gray-900 dark:text-white">{n.title}</p>
              <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.message}</p>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
