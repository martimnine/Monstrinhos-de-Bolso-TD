import React from 'react';
import { Play, RotateCcw, Trophy, ShieldAlert, ArrowRight } from 'lucide-react';
import type { GameStatus } from '../../types/game';

interface GameModalsProps {
  status: GameStatus;
  waveReached: number;
  totalWaves: number;
  gold: number;
  lives: number;
  capturedCount: number;
  hasNextMap?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onNextMap?: () => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  status,
  waveReached,
  totalWaves,
  gold,
  lives,
  capturedCount,
  hasNextMap,
  onResume,
  onRestart,
  onNextMap,
}) => {
  if (status !== 'paused' && status !== 'victory' && status !== 'gameover') {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-panel rounded-3xl w-full max-w-sm p-6 text-center space-y-5">
        {status === 'paused' && (
          <>
            <h2 className="font-display text-2xl font-bold text-white">
              Partida Pausada
            </h2>
            <p className="text-sm text-slate-300">
              Ajuste sua formação, confira os estilos da equipe ou retome a defesa da rota.
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={onResume}
                className="w-full min-h-[48px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Continuar</span>
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reiniciar Mapa</span>
              </button>
            </div>
          </>
        )}

        {status === 'victory' && (
          <>
            <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <Trophy className="w-7 h-7" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Rota Protegida!
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                Você superou todas as {totalWaves} ondas e defendeu o setor.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white/5 p-2.5">
                <div className="text-[11px] text-slate-400">Vidas</div>
                <div className="font-mono-num text-lg font-bold text-emerald-300">
                  {lives}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5">
                <div className="text-[11px] text-slate-400">Ouro</div>
                <div className="font-mono-num text-lg font-bold text-amber-300">
                  {gold}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5">
                <div className="text-[11px] text-slate-400">Capturas</div>
                <div className="font-mono-num text-lg font-bold text-cyan-300">
                  {capturedCount}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              {hasNextMap && onNextMap && (
                <button
                  type="button"
                  data-start="true"
                  onClick={onNextMap}
                  className="w-full min-h-[48px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-sky-500/25"
                >
                  <span>Avançar para Próximo Mapa</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onRestart}
                className="w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Jogar Novamente</span>
              </button>
            </div>
          </>
        )}

        {status === 'gameover' && (
          <>
            <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Defesa Rompida
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                A equipe resistiu até a onda {waveReached} de {totalWaves}.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-white/5 p-2.5">
                <div className="text-[11px] text-slate-400">Onda Alcançada</div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {waveReached}/{totalWaves}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5">
                <div className="text-[11px] text-slate-400">Capturados</div>
                <div className="font-mono-num text-lg font-bold text-cyan-300">
                  {capturedCount}
                </div>
              </div>
            </div>
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full min-h-[48px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Tentar Novamente</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
