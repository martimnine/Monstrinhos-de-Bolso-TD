import React from 'react';
import { CheckCircle2, Lock, MapPin, Play, Sparkles, X } from 'lucide-react';
import { STAGE_ORDER, STAGES } from '../../game/constants';
import type { StageId } from '../../types/game';

interface RouteMapModalProps {
  isOpen: boolean;
  currentStageId: StageId;
  maxUnlockedIndex: number;
  onSelectStage: (stageId: StageId) => void;
  onClose: () => void;
}

export const RouteMapModal: React.FC<RouteMapModalProps> = ({
  isOpen,
  currentStageId,
  maxUnlockedIndex,
  onSelectStage,
  onClose,
}) => {
  if (!isOpen) return null;

  const acts = [
    { title: 'Ato 1: Kanto Inicial', range: [0, 1, 2, 3, 4] },
    { title: 'Ato 2: Kanto Central', range: [5, 6, 7, 8, 9] },
    { title: 'Ato 3: A Trilha dos Campeões', range: [10, 11, 12, 13, 14] },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-md max-h-[90vh] flex flex-col glass-panel rounded-3xl border border-white/15 shadow-2xl overflow-hidden text-white">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-white">Mapa da Rota (15 Mapas)</h2>
              <p className="text-xs text-slate-400">Jornada contínua dividida em 3 Atos</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Acts List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {acts.map((act, actIdx) => (
            <div key={actIdx} className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400 px-1">
                {act.title}
              </h3>
              <div className="space-y-2">
                {act.range.map((idx) => {
                  const id = STAGE_ORDER[idx];
                  const st = STAGES[id];
                  const isUnlocked = idx <= maxUnlockedIndex;
                  const isCurrent = currentStageId === id;
                  const isCompleted = idx < maxUnlockedIndex;

                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => {
                        onSelectStage(id);
                        onClose();
                      }}
                      className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-sky-500/25 border-sky-400 shadow-md shadow-sky-500/20'
                          : isUnlocked
                            ? 'bg-slate-900/60 border-white/10 hover:border-white/30 hover:bg-slate-800/80 cursor-pointer'
                            : 'bg-slate-950/40 border-white/5 opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-sm shrink-0 ${
                            isCurrent
                              ? 'bg-sky-400 text-slate-950'
                              : isCompleted
                                ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-400'
                                : isUnlocked
                                  ? 'bg-slate-800 text-white'
                                  : 'bg-slate-900 text-slate-500'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-sm text-white truncate">
                              {st.name}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/10 text-slate-300 font-medium shrink-0">
                              {st.shortName}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 truncate mt-0.5">
                            {st.subtitle} · {st.waves.length} Ondas
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center">
                        {isCurrent ? (
                          <span className="text-xs font-bold text-sky-400 bg-sky-500/25 px-2.5 py-1 rounded-lg">
                            Atual
                          </span>
                        ) : isCompleted ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : isUnlocked ? (
                          <Play className="w-4 h-4 text-slate-300 fill-current" />
                        ) : (
                          <Lock className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/10 bg-slate-900/60 text-center">
          <p className="text-[11px] text-slate-400">
            Avance na Jornada completando cada mapa em sequência.
          </p>
        </div>
      </div>
    </div>
  );
};
