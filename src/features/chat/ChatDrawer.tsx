import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageCircle, Send, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAppStore } from '../../app/store';
import type { IncidentSource, Provenance } from '../../data/types';
import { GlassButton } from '../../components/ui/GlassButton';
import { ProvenanceBadge } from '../../components/ui/ProvenanceBadge';
import { SourceCitation } from '../../components/ui/SourceCitation';
import { useFocusTrap } from '../../components/ui/useFocusTrap';
import { getDictionary } from '../../i18n';
import { springSmooth, springSnappy } from '../../styles/motion';
import { buildLocalHelpAnswer } from './localHelp';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  provenances?: Provenance[];
  sources?: IncidentSource[];
}

/**
 * Claude Chatbot-ready Floating Glass Trigger & Drawer (Local Help Fallback).
 * Features anchored spring slide/scale transition, keyboard focus trapping,
 * Escape close with focus restoration, and zero nested glass-on-glass clutter.
 */
export function ChatDrawer() {
  const { chatOpen, toggleChat, closeChat, data, language, referenceNowIso, replayActive } =
    useAppStore();
  const location = useLocation();
  const t = getDictionary(language);

  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const listRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const seqRef = useRef(0);

  const isMapRoute =
    location.pathname === '/citizen/map' || location.pathname === '/admin/map';

  useFocusTrap(drawerRef, chatOpen, closeChat);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, chatOpen]);

  const submitQuery = async (raw: string) => {
    const trimmed = raw.trim().slice(0, 1000);
    if (!trimmed || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const nowIso = referenceNowIso ?? new Date().toISOString();
    const fallback = buildLocalHelpAnswer(trimmed, data, language, nowIso);
    const idBase = ++seqRef.current;
    setMessages(prev => [...prev, { id: `u-${idBase}`, sender: 'user', text: trimmed }]);
    setInput('');
    let answer: ChatMessage = {
      id: `a-${idBase}`, sender: 'assistant',
      text: (language === 'hi' ? '[स्थानीय सहायता] ' : '[Local help] ') + fallback.text,
      provenances: fallback.provenances, sources: fallback.sources,
    };
    try {
      const response = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed, language }),
        signal: AbortSignal.timeout(22000),
      });
      if (!response.ok) throw new Error('Assistant unavailable');
      const result = await response.json();
      if (typeof result.text !== 'string' || !result.text.trim()) throw new Error('Empty reply');
      answer = {
        id: `a-${idBase}`, sender: 'assistant',
        text: (language === 'hi' ? '[AI उत्तर] ' : '[AI answer] ') + result.text,
      };
    } catch {
      // Preserve deterministic, sourced local help if the provider is unavailable.
    } finally {
      setMessages(prev => [...prev, answer]);
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitQuery(input);
  };

  // Clear the mobile floating GlassTabBar (~72px) and the Ramnagra replay bar when active on map routes.
  const bottomOffsetClass =
    isMapRoute && replayActive
      ? 'bottom-[196px] md:bottom-[176px]'
      : location.pathname === '/'
        ? 'bottom-5'
        : 'bottom-24 md:bottom-5';

  return (
    <>
      <AnimatePresence>
        {!chatOpen && (
          <motion.div
            key="chat-trigger"
            initial={{ opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 8 }}
            transition={springSnappy}
            className={`fixed right-4 z-40 transition-[bottom] duration-200 ${bottomOffsetClass}`}
          >
            <GlassButton
              variant="glass"
              onClick={toggleChat}
              aria-label={t.chat.trigger}
              aria-expanded={chatOpen}
              aria-controls="aquagrid-chat-drawer"
              className="h-11 px-4 text-sm font-medium shadow-md"
            >
              <MessageCircle className="h-4 w-4 text-accent" aria-hidden="true" />
              <span className="hidden sm:inline">{t.chat.trigger}</span>
            </GlassButton>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {chatOpen && (
          <motion.aside
            key="chat-drawer"
            id="aquagrid-chat-drawer"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={t.chat.title}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
            transition={springSmooth}
            style={{ transformOrigin: 'bottom right' }}
            className="fixed bottom-4 right-4 z-50 flex h-[min(76dvh,560px)] w-[min(calc(100vw-2rem),400px)] flex-col overflow-hidden rounded-[var(--radius-xl)] border border-hairline bg-surface shadow-2xl focus:outline-none"
          >
            {/* Header (crisp solid surface-elevated inside solid drawer — zero glass-on-glass) */}
            <div className="flex items-center justify-between gap-3 border-b border-hairline bg-surface-elevated px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-text truncate">{t.chat.title}</h2>
                  <span className="rounded-md border border-hairline bg-bg px-1.5 py-0.5 text-[10px] font-medium text-text-secondary whitespace-nowrap">
                    {language === 'hi' ? 'AI / स्थानीय सहायता' : 'AI / Local help'}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-text-secondary truncate">
                  {t.chat.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={closeChat}
                aria-label={t.chat.close}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-bg text-text-secondary hover:text-text active:scale-[0.95] transition-all cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Messages */}
            <div
              ref={listRef}
              aria-live="polite"
              aria-relevant="additions"
              className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-bg"
            >
              <div className="rounded-[var(--radius-md)] border border-hairline bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-text">
                {t.chat.welcome}
              </div>

              {messages.length === 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {t.chat.quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => submitQuery(prompt)}
                      className="rounded-[var(--radius-md)] border border-hairline bg-surface px-2.5 py-1.5 text-left text-[11px] font-medium text-text hover:border-accent hover:text-accent active:scale-[0.98] transition-all cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={springSnappy}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-[var(--radius-md)] px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-accent text-white'
                        : 'border border-hairline bg-surface text-text'
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.provenances && msg.provenances.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {msg.provenances.map((p) => (
                          <ProvenanceBadge key={p} provenance={p} language={language} />
                        ))}
                      </div>
                    )}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2 space-y-1.5 pt-2 border-t border-hairline">
                        {msg.sources.map((src) => (
                          <SourceCitation
                            key={`${msg.id}-${src.url}`}
                            source={src}
                            language={language}
                            compact
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
              {busy && <p role="status" className="text-xs text-text-secondary">{language === 'hi' ? 'उत्तर तैयार हो रहा है…' : 'Preparing answer…'}</p>}
            </div>

            {/* Persistent quick prompts after first turn */}
            {messages.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto border-t border-hairline bg-surface px-3 py-1.5">
                {t.chat.quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => submitQuery(prompt)}
                    className="shrink-0 rounded-full border border-hairline bg-bg px-2.5 py-1 text-[10px] font-medium text-text-secondary hover:border-accent hover:text-text cursor-pointer whitespace-nowrap"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Input */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-hairline bg-surface px-3 py-2.5"
            >
              <input
                type="text"
                value={input}
                maxLength={1000}
                disabled={busy}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t.chat.placeholder}
                aria-label={t.chat.placeholder}
                className="h-9 flex-1 min-w-0 rounded-full border border-hairline bg-bg px-3.5 text-xs text-text placeholder:text-text-secondary focus:border-accent"
              />
              <GlassButton
                type="submit"
                variant="primary"
                size="icon"
                disabled={busy || !input.trim()}
                aria-label={t.chat.send}
                className="h-9 w-9"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              </GlassButton>
            </form>

            {/* Persistent safety footnote */}
            <div className="border-t border-hairline bg-surface px-3.5 py-1.5 text-[10px] leading-snug text-text-secondary">
              {t.chat.footnote}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
