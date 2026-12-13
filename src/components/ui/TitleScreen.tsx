import React from 'react';
import { Map as MapIcon, Play, Sparkles } from 'lucide-react';
import { STAGE_ORDER, STAGES } from '../../game/constants';
import type { StageId } from '../../types/game';

interface TitleScreenProps {
  stageId: StageId;
  onSelectStage: (stageId: StageId) => void;
  onOpenRouteMap: () => void;
  onStart: () => void;
  onOpenStudio: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  stageId,
  onSelectStage,
  onOpenRouteMap,
  onStart,
  onOpenStudio,
}) => {
  const currentStage = STAGES[stageId];
  const stageIdx = STAGE_ORDER.indexOf(stageId);

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-6 md:p-10 pointer-events-none bg-gradient-to-b from-slate-950/75 via-transparent to-slate-950/90">
      {/* Top Emblem & Title Lockup over calm negative sky space */}
      <div className="max-w-xl mx-auto w-full text-center pt-4 md:pt-8 pointer-events-auto">
        <div className="inline-flex items-center justify-center mb-3">
          <svg
            viewBox="0 0 80 80"
            className="w-16 h-16 drop-shadow-[0_6px_18px_rgba(52,211,153,0.35)]"
            aria-hidden="true"
          >
            <polygon
              points="40,6 70,22 70,58 40,74 10,58 10,22"
              fill="#0f172a"
              stroke="#34d399"
              strokeWidth="2.5"
            />
            <polygon
              points="40,16 58,28 52,54 40,62 28,54 22,28"
              fill="#1e293b"
              stroke="#38bdf8"
              strokeWidth="2"
            />
            <circle cx="40" cy="39" r="9" fill="#34d399" />
          </svg>
        </div>

        <h1 className="font-display text-4xl md:text-5xl font-extrabold tracking-tight text-white hud-text-stroke [text-wrap:balance]">
          Defesa da Liga
        </h1>
        <p className="mt-2.5 text-sm md:text-base text-slate-300 max-w-md mx-auto">
          Jornada contínua de 15 mapas táticos por Kanto, combinando estilos e protegendo a rota.
        </p>
      </div>

      {/* Bottom Action Cluster */}
      <div className="max-w-sm mx-auto w-full pb-6 flex flex-col gap-2.5 pointer-events-auto">
        {/* Current Stage Card */}
        <button
          type="button"
          onClick={onOpenRouteMap}
          className="w-full p-3 rounded-2xl glass-panel border border-sky-400/30 flex items-center justify-between gap-3 text-left hover:bg-slate-800/80 transition-all cursor-pointer shadow-lg shadow-sky-500/10"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-400 font-display font-bold text-sm shrink-0">
              {stageIdx + 1}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-sm text-white truncate">
                  {currentStage.name}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-sky-500/20 text-sky-300 font-medium shrink-0">
                  Ato {currentStage.actNumber}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {currentStage.subtitle} · {currentStage.waves.length} Ondas
              </p>
            </div>
          </div>
          <div className="shrink-0 flex items-center gap-1 text-xs font-bold text-sky-400">
            <MapIcon className="w-4 h-4" />
            <span>Ver Rota</span>
          </div>
        </button>

        <button
          type="button"
          data-start="true"
          onClick={onStart}
          className="w-full min-h-[52px] px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-500/25 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>Começar Partida</span>
        </button>

        <button
          type="button"
          onClick={onOpenStudio}
          className="w-full min-h-[46px] px-5 py-2.5 rounded-xl glass-panel text-slate-200 hover:text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <span>Abrir Estúdio .GLB (Personagens & Mapas)</span>
        </button>

        <p className="text-center text-xs text-slate-300 tracking-wide pt-1">
          Toque no piso livre do cenário para posicionar · Arraste para girar a câmera
        </p>
      </div>
    </div>
  );
};
