import { useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ShieldCheck, UserCheck, X } from 'lucide-react';
import { useAppStore } from '../../app/store';
import { GlassButton } from '../../components/ui/GlassButton';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { showToast } from '../../components/ui/Toast';
import { useFocusTrap } from '../../components/ui/useFocusTrap';
import { getDictionary } from '../../i18n';
import { backdropTransition, springSmooth } from '../../styles/motion';

type AuthTab = 'signin' | 'signup';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

/**
 * Firebase Auth-ready Account Modal (UI Shell only — Stage 5 connects `firebase/auth`).
 * Includes `AnimatePresence` backdrop/spring entrance, focus trap, Escape close,
 * focus restoration, and glass toast notification when Demo Mode is activated.
 */
export function AuthModal() {
  const { authShell, closeAuthModal, setAuthShellMode, language } = useAppStore();
  const t = getDictionary(language);

  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [shellMessage, setShellMessage] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap(panelRef, authShell.modalOpen, closeAuthModal);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setShellMessage(null);
    const trimmed = email.trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    if (!emailValid) {
      setError(t.auth.errEmail);
      return;
    }
    if (password.length < 6) {
      setError(t.auth.errPassword);
      return;
    }
    setError(null);
    setShellMessage(t.auth.shellNotice);
  };

  const handleGoogleClick = () => {
    setError(null);
    setShellMessage(t.auth.shellNotice);
  };

  const handleContinueDemo = () => {
    setError(null);
    setShellMessage(null);
    setAuthShellMode('demo', email.trim() || null);
    showToast(t.toasts.demoEnabled, 'info');
  };

  return (
    <AnimatePresence>
      {authShell.modalOpen && (
        <motion.div
          key="auth-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={backdropTransition}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeAuthModal();
            }
          }}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={springSmooth}
            className="liquid-glass w-full max-w-md rounded-[var(--radius-xl)] p-6 text-text focus:outline-none"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="auth-modal-title"
                  className="text-xl font-semibold tracking-tight text-text"
                >
                  {tab === 'signin' ? t.auth.titleSignIn : t.auth.titleCreate}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                  {t.auth.scopeNote}
                </p>
              </div>
              <button
                type="button"
                onClick={closeAuthModal}
                aria-label={t.auth.close}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface text-text-secondary hover:text-text active:scale-[0.95] transition-all cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {authShell.mode === 'demo' && (
              <div className="mt-4 flex items-center gap-2 rounded-[var(--radius-md)] border border-status-restored/30 bg-status-restored-bg/60 px-3 py-2 text-xs text-status-restored">
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.auth.demoActiveNote}</span>
              </div>
            )}

            <div className="mt-5">
              <SegmentedControl<AuthTab>
                value={tab}
                onChange={(next) => {
                  setTab(next);
                  setError(null);
                  setShellMessage(null);
                }}
                ariaLabel={t.auth.signIn}
                size="sm"
                fullWidth
                glass={false}
                options={[
                  { value: 'signin', label: t.auth.signIn },
                  { value: 'signup', label: t.auth.createAccount },
                ]}
              />
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={handleGoogleClick}
                className="flex h-10 w-full items-center justify-center gap-2.5 rounded-[var(--radius-pill)] border border-hairline bg-bg px-4 text-sm font-medium text-text hover:bg-surface active:scale-[0.98] transition-all cursor-pointer"
              >
                <GoogleMark />
                <span>{t.auth.googleBtn}</span>
              </button>
            </div>

            <div className="my-4 flex items-center gap-3 text-[11px] text-text-secondary">
              <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
              <span>{t.auth.orDivider}</span>
              <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-3">
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-text mb-1"
                >
                  {t.auth.emailLabel}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="h-10 w-full rounded-[var(--radius-md)] border border-hairline bg-bg px-3 text-sm text-text placeholder:text-text-secondary focus:border-accent"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-text mb-1"
                >
                  {t.auth.passwordLabel}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="h-10 w-full rounded-[var(--radius-md)] border border-hairline bg-bg px-3 text-sm text-text placeholder:text-text-secondary focus:border-accent"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-[var(--radius-sm)] border border-status-reported/35 bg-status-reported-bg px-3 py-2 text-xs text-status-reported"
                >
                  {error}
                </p>
              )}

              {shellMessage && (
                <p
                  role="status"
                  className="rounded-[var(--radius-sm)] border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-text"
                >
                  {shellMessage}
                </p>
              )}

              <GlassButton
                type="submit"
                variant="primary"
                className="w-full justify-center mt-1"
              >
                {tab === 'signin' ? t.auth.submitSignIn : t.auth.submitCreate}
              </GlassButton>
            </form>

            <div className="mt-3 pt-3 border-t border-hairline">
              <GlassButton
                variant="subtle"
                onClick={handleContinueDemo}
                className="w-full justify-center"
              >
                <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>{t.auth.demoBtn}</span>
              </GlassButton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
