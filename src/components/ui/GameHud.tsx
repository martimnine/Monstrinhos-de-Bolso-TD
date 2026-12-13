import React, { useState } from 'react';
import {
  Crosshair,
  FastForward,
  Heart,
  Coins,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  MessageSquare,
  MessageSquareOff,
  ArrowUpCircle,
  Trash2,
  LocateFixed,
  Target,
  Repeat,
  Map as MapIcon,
  Leaf,
  Swords,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CLASS_META,
  FACTION_META,
  MAX_TEAM_SLOTS,
  STAGE_ORDER,
  STAGES,
  TARGETING_LABELS,
  WAVES,
} from '../../game/constants';
import {
  computeEffectiveUnitStats,
  computeSupportAuraForSlot,
  getCharacterDef,
} from '../../game/rules';
import type {
  ActiveSynergy,
  MentorMessage,
  OwnedUnit,
  PlacedTower,
  StageId,
} from '../../types/game';
import { MentorOverlay } from './MentorOverlay';

interface GameHudProps {
  stageId: StageId;
  waveIndex: number;
  waveActive: boolean;
  autoWave: boolean;
  gold: number;
  lives: number;
  captureCharges: number;
  capturableEnemyCount: number;
  recruitMode: boolean;
  speedMultiplier: 1 | 2;
  muted: boolean;
  mentorEnabled: boolean;
  mentorMessage: MentorMessage | null;
  teamUnitIds: string[];
  ownedUnits: OwnedUnit[];
  placedTowers: PlacedTower[];
  synergies: ActiveSynergy[];
  selectedTeamUnitId: string | null;
  selectedSlotId: string | null;
  onOpenRouteMap: () => void;
  onToggleSpeed: () => void;
  onToggleAutoWave: () => void;
  onToggleMute: () => void;
  onToggleMentor: () => void;
  onDismissMentor: () => void;
  onPause: () => void;
  onResetCamera: () => void;
  onStartWave: () => void;
  onToggleRecruitMode: () => void;
  onSelectTeamUnit: (instanceId: string) => void;
  onPromoteTower: (slotId: string) => void;
  onCycleTargeting: (slotId: string) => void;
  onRemoveTower: (slotId: string) => void;
  onClearSlotSelection: () => void;
  onSelectStage: (stageId: StageId) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  stageId,
  waveIndex,
  waveActive,
  autoWave,
  gold,
  lives,
  captureCharges,
  capturableEnemyCount,
  recruitMode,
  speedMultiplier,
  muted,
  mentorEnabled,
  mentorMessage,
  teamUnitIds,
  ownedUnits,
  placedTowers,
  synergies,
  selectedTeamUnitId,
  selectedSlotId,
  onOpenRouteMap,
  onToggleSpeed,
  onToggleAutoWave,
  onToggleMute,
  onToggleMentor,
  onDismissMentor,
  onPause,
  onResetCamera,
  onStartWave,
  onToggleRecruitMode,
  onSelectTeamUnit,
  onPromoteTower,
  onCycleTargeting,
  onRemoveTower,
  onClearSlotSelection,
  onSelectStage,
}) => {
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);

  const currentStage = STAGES[stageId];
  const stageWaves = currentStage.waves;
  const currentWave = stageWaves[Math.min(waveIndex, stageWaves.length - 1)];
  const currentStageIdx = STAGE_ORDER.indexOf(stageId);
  const nextStageId =
    STAGE_ORDER[(currentStageIdx + 1) % STAGE_ORDER.length];
  const activeSynergies = synergies.filter((s) => s.count > 0);

  const selectedTower = selectedSlotId
    ? placedTowers.find((t) => t.slotId === selectedSlotId)
    : undefined;
  const selectedTowerUnit = selectedTower
    ? ownedUnits.find((u) => u.instanceId === selectedTower.unitInstanceId)
    : undefined;
  const selectedTowerDef = selectedTower
    ? getCharacterDef(selectedTower.characterId)
    : undefined;
  const selectedTowerAura = selectedTower
    ? computeSupportAuraForSlot(selectedTower.slotId, placedTowers, ownedUnits)
    : 0;
  const selectedTowerStats =
    selectedTower && selectedTowerDef && selectedTowerUnit
      ? computeEffectiveUnitStats(
          selectedTowerDef,
          selectedTowerUnit.starLevel,
          synergies,
          selectedTowerAura,
        )
      : null;

  const promoteCost = selectedTowerUnit
    ? selectedTowerUnit.starLevel === 1
      ? 75
      : selectedTowerUnit.starLevel === 2
        ? 140
        : 0
    : 0;

  return (
    <div className="fixed inset-x-0 top-0 bottom-16 z-20 pointer-events-none flex flex-col justify-between p-2 sm:p-3 md:p-4 overflow-x-hidden">
      {/* Top Zone: Translucent Compact HUD + Collapsible Tools + Synergy Strip + Mentor */}
      <div className="flex flex-col gap-1.5 w-full max-w-5xl mx-auto min-w-0">
        <div className="pointer-events-auto glass-panel rounded-2xl px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-2 min-w-0">
          {/* Core Readouts */}
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] font-semibold text-slate-400">
                Onda
              </span>
              <span className="font-mono-num text-xs sm:text-base font-bold text-white">
                {Math.min(waveIndex + 1, stageWaves.length)}/{stageWaves.length}
              </span>
            </div>

            <div className="flex items-center gap-1 text-amber-300 shrink-0">
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono-num text-xs sm:text-base font-bold">
                {gold}
              </span>
            </div>

            <div className="flex items-center gap-1 text-rose-400 shrink-0">
              <Heart className="w-3.5 h-3.5 shrink-0 fill-current" />
              <span className="font-mono-num text-xs sm:text-base font-bold">
                {lives}
              </span>
            </div>

            <div
              className="flex items-center gap-1 text-cyan-300 shrink-0"
              title="Cargas de Recrutamento (<25% HP)"
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono-num text-xs sm:text-base font-bold">
                {captureCharges}
              </span>
            </div>
          </div>

          {/* Primary Always-Visible Quick Controls (Stage, Speed, Audio, Pause, More on Mobile) */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenRouteMap}
              title={`Abrir Mapa da Rota (atual: ${currentStage.name})`}
              className="min-h-[40px] px-2 sm:px-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-sky-100 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <MapIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="hidden sm:inline">Ato {currentStage.actNumber} · {currentStage.shortName}</span>
              <span className="sm:hidden">{currentStageIdx + 1}/15</span>
            </button>

            <button
              type="button"
              onClick={onToggleSpeed}
              aria-label={`Velocidade ${speedMultiplier}x`}
              className={`min-w-[40px] min-h-[40px] px-2 rounded-xl text-xs font-mono-num font-bold flex items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                speedMultiplier === 2
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/10 text-slate-200 hover:bg-white/15'
              }`}
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>{speedMultiplier}x</span>
            </button>

            {/* Desktop inline tools; mobile tucked behind compact drawer button */}
            <button
              type="button"
              onClick={onResetCamera}
              aria-label="Centralizar câmera"
              className="hidden sm:flex min-w-[40px] min-h-[40px] rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 items-center justify-center cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMentor}
              aria-label={
                mentorEnabled
                  ? 'Desativar dicas do Mentor'
                  : 'Ativar dicas do Mentor'
              }
              title={
                mentorEnabled
                  ? 'Desativar dicas do Mentor'
                  : 'Ativar dicas do Mentor'
              }
              className={`hidden sm:flex min-w-[40px] min-h-[40px] rounded-xl items-center justify-center transition-colors cursor-pointer ${
                mentorEnabled
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/35'
                  : 'bg-white/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              {mentorEnabled ? (
                <MessageSquare className="w-4 h-4" />
              ) : (
                <MessageSquareOff className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Ativar som' : 'Silenciar som'}
              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                muted
                  ? 'bg-rose-500/25 border border-rose-400/40 text-rose-200'
                  : 'bg-white/10 hover:bg-white/15 text-slate-200'
              }`}
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileToolsOpen((o) => !o)}
              aria-label="Mais controles"
              aria-expanded={mobileToolsOpen}
              className={`sm:hidden min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                mobileToolsOpen
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/35'
                  : 'bg-white/10 text-slate-200'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="Pausar partida"
              className="hidden sm:flex min-w-[40px] min-h-[40px] rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 items-center justify-center cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Collapsible Secondary Controls Row */}
        {mobileToolsOpen && (
          <div className="sm:hidden pointer-events-auto glass-panel-soft rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => {
                onResetCamera();
                setMobileToolsOpen(false);
              }}
              className="flex-1 min-h-[40px] px-2 rounded-lg bg-white/10 text-[11px] font-semibold text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5 text-cyan-300" />
              <span>Câmera</span>
            </button>

            <button
              type="button"
              onClick={onToggleMentor}
              className={`flex-1 min-h-[40px] px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                mentorEnabled
                  ? 'bg-sky-500/25 text-sky-100 border border-sky-400/35'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {mentorEnabled ? (
                <MessageSquare className="w-3.5 h-3.5" />
              ) : (
                <MessageSquareOff className="w-3.5 h-3.5" />
              )}
              <span>Professor</span>
            </button>

            <button
              type="button"
              onClick={onPause}
              className="flex-1 min-h-[40px] px-2 rounded-lg bg-white/10 text-[11px] font-semibold text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5 text-amber-300" />
              <span>Pausar</span>
            </button>
          </div>
        )}

        {/* Active Style & Type Strip */}
        {activeSynergies.length > 0 && (
          <div className="pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1 rounded-xl glass-panel-soft self-start text-[11px] sm:text-xs max-w-full">
            {activeSynergies.map((syn) => {
              const IconComp =
                syn.faction === 'Fera'
                  ? Leaf
                  : syn.faction === 'Místico'
                    ? Sparkles
                    : syn.faction === 'Combate'
                      ? Swords
                      : Shield;
              const isActiveTier = syn.tier > 0;
              return (
                <div
                  key={syn.faction}
                  className="flex items-center gap-1 whitespace-nowrap"
                >
                  <IconComp
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: FACTION_META[syn.faction].color }}
                    aria-hidden="true"
                  />
                  <span
                    className={
                      isActiveTier
                        ? 'font-semibold text-white'
                        : 'text-slate-300'
                    }
                  >
                    {syn.faction}
                  </span>
                  <span
                    className={`font-mono-num font-bold ${
                      isActiveTier ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {syn.count}
                  </span>
                  {isActiveTier && (
                    <>
                      <span aria-hidden="true" className="text-slate-500">
                        ·
                      </span>
                      <span className="text-emerald-300 font-medium">
                        {syn.bonusLabel}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Mentor Overlay */}
        <MentorOverlay
          message={mentorMessage}
          enabled={mentorEnabled}
          onDismiss={onDismissMentor}
        />
      </div>

      {/* Bottom Zone: Selected Tower Card + Primary Wave/Recruit Action + 6-Slot Team Dock */}
      <div className="flex flex-col gap-1.5 sm:gap-2 w-full max-w-xl mx-auto min-w-0">
        {/* Selected Placed Tower Inspector */}
        {selectedTower && selectedTowerDef && selectedTowerUnit && selectedTowerStats && (
          <div className="pointer-events-auto glass-panel rounded-2xl p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {selectedTowerDef.dexNumber && (
                  <span className="font-mono-num text-[11px] text-slate-400">
                    #{String(selectedTowerDef.dexNumber).padStart(3, '0')}
                  </span>
                )}
                <span className="font-display font-bold text-sm text-white truncate">
                  {selectedTowerDef.name}
                </span>
                <span className="text-xs text-amber-300 font-bold shrink-0">
                  {'★'.repeat(selectedTowerUnit.starLevel)}
                </span>
              </div>
              <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                {selectedTowerDef.elementLabel && (
                  <>
                    <span className="text-white/90 font-medium">
                      {selectedTowerDef.elementLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span style={{ color: CLASS_META[selectedTowerDef.unitClass].color }}>
                  {selectedTowerDef.unitClass}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  Dano {selectedTowerStats.damage}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  Alcance {selectedTowerStats.range}m
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onCycleTargeting(selectedTower.slotId)}
                aria-label="Alternar prioridade de alvo"
                className="min-h-[44px] px-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-sky-100 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Target className="w-3.5 h-3.5 text-sky-300" />
                <span>{TARGETING_LABELS[selectedTower.targeting]}</span>
              </button>

              {selectedTowerUnit.starLevel < 3 && (
                <button
                  type="button"
                  disabled={gold < promoteCost}
                  onClick={() => onPromoteTower(selectedTower.slotId)}
                  className="min-h-[44px] px-3 rounded-xl bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  <span className="font-mono-num">{promoteCost}g</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onRemoveTower(selectedTower.slotId)}
                aria-label="Recolher unidade para o time"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onClearSlotSelection}
                className="min-h-[44px] px-3 rounded-xl bg-white/10 text-slate-200 text-xs font-medium cursor-pointer ml-auto sm:ml-0"
              >
                Fechar
              </button>
            </div>
          </div>
        )}

        {/* Action Strip: Wave Trigger + Auto-Wave + Recruit Trigger */}
        <div className="pointer-events-auto flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            disabled={waveActive || waveIndex >= stageWaves.length}
            onClick={onStartWave}
            className={`flex-1 min-w-0 min-h-[46px] px-2.5 sm:px-3.5 rounded-xl font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              waveActive
                ? 'glass-panel-soft text-slate-300 cursor-default'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20 active:scale-[0.98]'
            }`}
          >
            {waveActive ? (
              <>
                <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
                <span className="truncate">
                  Onda {waveIndex + 1}: {currentWave.title}
                </span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span className="truncate">
                  Iniciar Onda {Math.min(waveIndex + 1, stageWaves.length)}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleAutoWave}
            aria-pressed={autoWave}
            aria-label="Alternar início automático de ondas"
            title="Auto-Onda"
            className={`min-h-[46px] px-2.5 sm:px-3 rounded-xl text-xs font-bold flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
              autoWave
                ? 'bg-sky-400 text-slate-950'
                : 'glass-panel-soft text-slate-300 hover:text-white'
            }`}
          >
            <Repeat className="w-3.5 h-3.5 shrink-0" />
            <span>Auto</span>
          </button>

          <button
            type="button"
            disabled={captureCharges <= 0}
            onClick={onToggleRecruitMode}
            className={`min-h-[46px] px-2.5 sm:px-3 rounded-xl font-semibold text-xs flex items-center gap-1 transition-all cursor-pointer shrink-0 ${
              recruitMode
                ? 'bg-amber-400 text-slate-950 font-bold'
                : capturableEnemyCount > 0 && captureCharges > 0
                  ? 'bg-amber-500/25 border border-amber-400/60 text-amber-200'
                  : 'glass-panel-soft text-slate-300 disabled:opacity-45'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
            <span>
              Recrutar
              {capturableEnemyCount > 0 ? ` (${capturableEnemyCount})` : ''}
            </span>
          </button>
        </div>

        {/* 6-Slot Team Dock */}
        <div
          className="pointer-events-auto glass-panel rounded-2xl p-1.5 sm:p-2 grid grid-cols-6 gap-1 sm:gap-1.5"
          aria-label="Time ativo de 6 personagens"
        >
          {Array.from({ length: MAX_TEAM_SLOTS }).map((_, idx) => {
            const unitId = teamUnitIds[idx];
            const unit = unitId
              ? ownedUnits.find((u) => u.instanceId === unitId)
              : undefined;
            const def = unit ? getCharacterDef(unit.characterId) : undefined;
            const isPlaced = Boolean(
              unit && placedTowers.some((t) => t.unitInstanceId === unit.instanceId),
            );
            const isSelected = Boolean(
              unit && selectedTeamUnitId === unit.instanceId,
            );

            if (!unit || !def) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[58px] rounded-xl border border-dashed border-white/10 bg-slate-950/40 flex items-center justify-center text-[10px] text-slate-500"
                >
                  Vazio
                </div>
              );
            }

            return (
              <button
                key={unit.instanceId}
                type="button"
                onClick={() => onSelectTeamUnit(unit.instanceId)}
                className={`min-h-[58px] rounded-xl px-1 py-1.5 sm:p-1.5 flex flex-col items-center justify-between text-center transition-all cursor-pointer relative ${
                  isSelected
                    ? 'bg-emerald-500/25 border-2 border-emerald-400'
                    : isPlaced
                      ? 'bg-sky-500/15 border border-sky-400/40'
                      : 'bg-white/5 hover:bg-white/10 border border-white/10'
                }`}
              >
                <div className="w-full flex items-center justify-between text-[8.5px] sm:text-[9px] font-mono-num">
                  <span className="text-amber-300 font-bold">
                    {unit.starLevel}★
                  </span>
                  <span className="text-slate-300">
                    {isPlaced ? 'Em jogo' : `${def.cost}g`}
                  </span>
                </div>

                <div
                  className="w-3.5 h-3.5 rounded-full border border-white/30 my-0.5"
                  style={{ backgroundColor: def.primaryColor }}
                />

                <span className="text-[9px] sm:text-[10px] font-semibold text-white truncate w-full leading-tight">
                  {def.name.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
