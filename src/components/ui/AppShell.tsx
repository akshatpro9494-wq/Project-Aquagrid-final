import { useEffect, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Monitor, Moon, Sun, User } from 'lucide-react';
import { useAppStore, type ThemeMode } from '../../app/store';
import { AuthModal } from '../../features/auth/AuthModal';
import { ChatDrawer } from '../../features/chat';
import { getDictionary, type Language } from '../../i18n';
import { pageTransition } from '../../styles/motion';
import { ErrorBoundary } from './ErrorBoundary';
import { GlassSidebar } from './GlassSidebar';
import { GlassTabBar } from './GlassTabBar';
import { StaleDataBanner } from './StaleDataBanner';
import { ToastViewport } from './Toast';
import { ReactiveGlassSurface } from './useReactiveGlass';

interface AppShellProps {
  children: ReactNode;
}

/**
 * Pure helper mapping current route path + language to localized browser `<title>`.
 */
export function resolveRouteTitle(pathname: string, language: Language): string {
  const t = getDictionary(language);
  const base = `${t.app.name} — ${t.app.city}`;
  switch (pathname) {
    case '/':
      return `${t.app.name} — ${t.app.tagline}`;
    case '/citizen/map':
      return `${t.pages.citizenMap.title} · ${base}`;
    case '/citizen/alerts':
      return `${t.pages.citizenAlerts.title} · ${base}`;
    case '/citizen/report':
      return `${t.pages.citizenReport.title} · ${base}`;
    case '/citizen/calculator':
      return `${t.pages.citizenCalculator.title} · ${base}`;
    case '/admin/map':
      return `${t.pages.adminMap.title} · ${base}`;
    case '/admin/simulator':
      return `${t.pages.adminSimulator.title} · ${base}`;
    case '/admin/allocation':
      return `${t.pages.adminAllocation.title} · ${base}`;
    case '/admin/analytics':
      return `${t.pages.adminAnalytics.title} · ${base}`;
    default:
      return base;
  }
}

export function AppShell({ children }: AppShellProps) {
  const {
    theme,
    language,
    setTheme,
    setLanguage,
    sidebarExpanded,
    openAuthModal,
    authShell,
  } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();
  const t = getDictionary(language);

  useEffect(() => {
    document.title = resolveRouteTitle(location.pathname, language);
  }, [location.pathname, language]);

  const isLanding = location.pathname === '/';
  const isFullBleedMap =
    location.pathname === '/citizen/map' || location.pathname === '/admin/map';

  if (isLanding) {
    const cycleTheme = () => {
      const order: ThemeMode[] = ['light', 'dark', 'system'];
      setTheme(order[(order.indexOf(theme) + 1) % order.length]);
    };
    const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;

    return (
      <div className="min-h-dvh bg-bg text-text relative">
        <a href="#main-content" className="skip-link">
          {t.a11y.skipToContent}
        </a>

        {/* Minimal floating glass theme / language / account pill in top-right */}
        <div className="fixed right-3 top-3 z-40 sm:right-5 sm:top-5">
          <ReactiveGlassSurface className="flex items-center gap-1 rounded-[var(--radius-pill)] p-1">
            <button
              type="button"
              onClick={cycleTheme}
              title={`${t.theme.label}: ${t.theme[theme]}`}
              aria-label={`${t.theme.label}: ${t.theme[theme]}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-text hover:bg-text/8 active:scale-[0.97] transition-all cursor-pointer"
            >
              <ThemeIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.theme[theme]}</span>
            </button>

            <span className="h-4 w-px bg-hairline" aria-hidden="true" />

            <div
              className="inline-flex items-center"
              role="group"
              aria-label={t.language.label}
            >
              {(['en', 'hi'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  aria-pressed={language === lang}
                  className={`h-8 rounded-full px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    language === lang
                      ? 'bg-accent text-white'
                      : 'text-text-secondary hover:text-text'
                  }`}
                >
                  {lang === 'en' ? 'EN' : 'हिन्दी'}
                </button>
              ))}
            </div>

            <span className="h-4 w-px bg-hairline" aria-hidden="true" />

            <button
              type="button"
              onClick={openAuthModal}
              aria-label={
                authShell.mode === 'demo' ? t.sidebar.demoActive : t.sidebar.account
              }
              title={
                authShell.mode === 'demo' ? t.sidebar.demoActive : t.sidebar.account
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-text hover:bg-text/8 active:scale-[0.97] transition-all cursor-pointer"
            >
              <User className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span className="hidden sm:inline">
                {authShell.mode === 'demo' ? t.sidebar.demoActive : t.auth.signIn}
              </span>
            </button>
          </ReactiveGlassSurface>
        </div>

        <main id="main-content" tabIndex={-1} className="focus:outline-none">
          <ErrorBoundary resetKey={location.pathname} onGoHome={() => navigate('/')}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={pageTransition}
            >
              {children}
            </motion.div>
          </ErrorBoundary>
        </main>
        <AuthModal />
        <ChatDrawer />
        <ToastViewport />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-bg text-text relative">
      <a href="#main-content" className="skip-link">
        {t.a11y.skipToContent}
      </a>

      <GlassSidebar />
      <GlassTabBar />

      {isFullBleedMap ? (
        <main
          id="main-content"
          tabIndex={-1}
          className="relative h-dvh w-full overflow-hidden focus:outline-none"
        >
          <ErrorBoundary resetKey={location.pathname} onGoHome={() => navigate('/')}>
            {children}
          </ErrorBoundary>
        </main>
      ) : (
        <main
          id="main-content"
          tabIndex={-1}
          className={`min-h-dvh transition-[padding-left] duration-250 ease-out px-4 pt-16 pb-28 md:pt-7 md:pb-14 md:pr-7 focus:outline-none ${
            sidebarExpanded ? 'md:pl-[292px]' : 'md:pl-[108px]'
          }`}
        >
          <div className="mx-auto w-full max-w-6xl space-y-6">
            <StaleDataBanner />
            <ErrorBoundary resetKey={location.pathname} onGoHome={() => navigate('/')}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={pageTransition}
              >
                {children}
              </motion.div>
            </ErrorBoundary>
          </div>
        </main>
      )}

      <AuthModal />
      <ChatDrawer />
      <ToastViewport />
    </div>
  );
}
