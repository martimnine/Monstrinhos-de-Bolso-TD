import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { MentorExpression, MentorMessage } from '../../types/game';

interface MentorOverlayProps {
  message: MentorMessage | null;
  enabled: boolean;
  onDismiss: () => void;
}

const ProfessorPortrait: React.FC<{ expression: MentorExpression }> = ({
  expression,
}) => {
  const accent =
    expression === 'alert'
      ? '#f59e0b'
      : expression === 'excited'
        ? '#34d399'
        : '#38bdf8';

  return (
    <svg
      viewBox="0 0 64 64"
      className="w-12 h-12 shrink-0 rounded-xl bg-slate-900/90 border border-white/15"
      aria-hidden="true"
    >
      {/* Background Glow */}
      <circle cx="32" cy="32" r="28" fill={accent} fillOpacity="0.14" />
      {/* Lab Coat Shoulders */}
      <path
        d="M12 60 C14 46, 22 42, 32 42 C42 42, 50 46, 52 60 Z"
        fill="#e2e8f0"
      />
      <path d="M27 42 L32 54 L37 42 Z" fill={accent} />
      {/* Head */}
      <circle cx="32" cy="27" r="13" fill="#f5cba7" />
      {/* Hair / Silver Researcher Swept Hair */}
      <path
        d="M18 26 C18 14, 27 10, 36 12 C44 13, 47 20, 46 27 C43 20, 36 17, 27 18 C22 19, 20 23, 18 26 Z"
        fill="#cbd5e1"
      />
      {/* Glasses */}
      <rect
        x="21"
        y="24"
        width="9"
        height="6"
        rx="2"
        fill="none"
        stroke="#0f172a"
        strokeWidth="1.8"
      />
      <rect
        x="34"
        y="24"
        width="9"
        height="6"
        rx="2"
        fill="none"
        stroke="#0f172a"
        strokeWidth="1.8"
      />
      <line x1="30" y1="27" x2="34" y2="27" stroke="#0f172a" strokeWidth="1.6" />

      {/* Eyes & Brows by Expression */}
      {expression === 'alert' ? (
        <>
          <line x1="22" y1="22" x2="29" y2="24" stroke="#0f172a" strokeWidth="1.8" />
          <line x1="42" y1="22" x2="35" y2="24" stroke="#0f172a" strokeWidth="1.8" />
          <circle cx="25.5" cy="27" r="1.5" fill="#0f172a" />
          <circle cx="38.5" cy="27" r="1.5" fill="#0f172a" />
          <ellipse cx="32" cy="35" rx="3" ry="2.2" fill="#7f1d1d" />
        </>
      ) : expression === 'excited' ? (
        <>
          <path d="M23 27 Q25.5 24.5 28 27" stroke="#0f172a" strokeWidth="1.8" fill="none" />
          <path d="M36 27 Q38.5 24.5 41 27" stroke="#0f172a" strokeWidth="1.8" fill="none" />
          <path d="M26 33 Q32 39 38 33" stroke="#0f172a" strokeWidth="2" fill="none" />
        </>
      ) : (
        <>
          <circle cx="25.5" cy="27" r="1.4" fill="#0f172a" />
          <circle cx="38.5" cy="27" r="1.4" fill="#0f172a" />
          <path d="M28 34 Q32 36.5 36 34" stroke="#0f172a" strokeWidth="1.8" fill="none" />
        </>
      )}

      {/* Ear Comms */}
      <circle cx="46" cy="29" r="3" fill={accent} />
    </svg>
  );
};

export const MentorOverlay: React.FC<MentorOverlayProps> = ({
  message,
  enabled,
  onDismiss,
}) => {
  const [visibleChars, setVisibleChars] = useState(0);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const messageId = message?.id ?? null;
  const fullText = message?.text ?? '';

  useEffect(() => {
    if (!messageId || !enabled) {
      setVisibleChars(0);
      return;
    }

    const total = fullText.length;
    setVisibleChars(Math.min(2, total));
    const startTime = performance.now();
    // ~95 chars/sec smooth typewriter without getting reset by parent simulation renders
    const charsPerMs = 0.095;

    const typeInterval = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const nextCount = Math.min(total, Math.max(2, Math.floor(elapsed * charsPerMs)));
      setVisibleChars(nextCount);
      if (nextCount >= total) {
        window.clearInterval(typeInterval);
      }
    }, 20);

    const typingDuration = Math.ceil(total / charsPerMs);
    const autoDismissDelay = Math.max(6500, typingDuration + 4800);
    const autoDismiss = window.setTimeout(() => {
      onDismissRef.current();
    }, autoDismissDelay);

    return () => {
      window.clearInterval(typeInterval);
      window.clearTimeout(autoDismiss);
    };
  }, [messageId, fullText, enabled]);

  const subtitleLabel =
    message?.expression === 'alert'
      ? 'Nota de Rota'
      : message?.expression === 'excited'
        ? 'Diário de Campo'
        : 'Diário de Campo';

  const borderTone =
    message?.expression === 'alert'
      ? 'border-amber-400/40'
      : message?.expression === 'excited'
        ? 'border-emerald-400/40'
        : 'border-sky-400/35';

  const nameTone =
    message?.expression === 'alert'
      ? 'text-amber-300'
      : message?.expression === 'excited'
        ? 'text-emerald-300'
        : 'text-sky-300';

  return (
    <AnimatePresence>
      {message && enabled && (
        <motion.div
          key={message.id}
          initial={{ opacity: 0, y: -10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="pointer-events-auto w-full max-w-md mx-auto px-3"
          role="status"
          aria-live="polite"
          data-testid="mentor-panel"
        >
          <div
            onClick={() => onDismissRef.current()}
            className={`glass-panel ${borderTone} rounded-2xl p-3 flex items-start gap-3 cursor-pointer transition-transform active:scale-[0.99]`}
          >
            <ProfessorPortrait expression={message.expression} />

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 truncate">
                  <span className={nameTone}>Prof. Carvalho</span>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="text-slate-300">{subtitleLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDismissRef.current();
                  }}
                  aria-label="Fechar fala do Prof. Carvalho"
                  className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs font-bold text-white mt-0.5 truncate">
                {message.title}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-200">
                {fullText.slice(0, visibleChars)}
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
