import React, { useMemo, useState } from 'react';
import { ArrowUpCircle, Check, Plus, Search, Shield, Sparkles } from 'lucide-react';
import {
  CLASS_META,
  FACTION_META,
  MAX_TEAM_SLOTS,
} from '../../game/constants';
import { computeEffectiveUnitStats, getCharacterDef } from '../../game/rules';
import type {
  FactionGroup,
  GlbCustomAsset,
  OwnedUnit,
  PlacedTower,
  UnitClass,
} from '../../types/game';

interface RosterViewProps {
  gold: number;
  ownedUnits: OwnedUnit[];
  teamUnitIds: string[];
  placedTowers: PlacedTower[];
  customGlbs: Record<string, GlbCustomAsset>;
  onToggleTeamMember: (instanceId: string) => void;
  onPromoteUnit: (instanceId: string) => void;
  onOpenUnitInStudio: (characterId: string) => void;
}

export const RosterView: React.FC<RosterViewProps> = ({
  gold,
  ownedUnits,
  teamUnitIds,
  placedTowers,
  customGlbs,
  onToggleTeamMember,
  onPromoteUnit,
  onOpenUnitInStudio,
}) => {
  const [classFilter, setClassFilter] = useState<'Todas' | UnitClass>('Todas');
  const [factionFilter, setFactionFilter] = useState<'Todas' | FactionGroup>(
    'Todas',
  );
  const [searchQuery, setSearchQuery] = useState('');

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ownedUnits.filter((u) => {
      const def = getCharacterDef(u.characterId);
      if (classFilter !== 'Todas' && def.unitClass !== classFilter) return false;
      if (factionFilter !== 'Todas' && def.faction !== factionFilter)
        return false;
      if (q) {
        const dexText = def.dexNumber ? `#${String(def.dexNumber).padStart(3, '0')}` : '';
        const matches =
          def.name.toLowerCase().includes(q) ||
          dexText.includes(q) ||
          String(def.dexNumber ?? '').includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [ownedUnits, classFilter, factionFilter, searchQuery]);

  const classes: ('Todas' | UnitClass)[] = [
    'Todas',
    'Atirador',
    'Ataque em Área',
    'Suporte de Campo',
    'Caçador de Pesados',
  ];

  const factions: ('Todas' | FactionGroup)[] = [
    'Todas',
    'Fera',
    'Místico',
    'Combate',
    'Aço',
  ];

  return (
    <div className="fixed inset-x-0 top-0 bottom-16 z-20 overflow-y-auto overflow-x-hidden custom-scroll bg-[#080e1b]/95 p-3 sm:p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-4 sm:space-y-5 min-w-0">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-2xl md:text-3xl font-bold text-white">
              Equipe e Reserva Pokémon
            </h2>
            <p className="text-sm text-slate-300 mt-0.5">
              Monte seu time de até {MAX_TEAM_SLOTS} Pokémon, evolua estrelas e personalize modelos no Estúdio .GLB.
            </p>
          </div>
          <div className="glass-panel-soft rounded-xl px-3.5 py-2 flex items-center gap-3 text-sm">
            <span className="text-slate-300">
              Time: <strong className="font-mono-num text-white">{teamUnitIds.length}/{MAX_TEAM_SLOTS}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-amber-300 font-mono-num font-bold">
              {gold} Ouro
            </span>
          </div>
        </div>

        {/* Active 6-Slot Squad Bar */}
        <section aria-label="Time ativo">
          <h3 className="text-xs font-semibold text-slate-400 mb-2">
            Formação Ativa ({teamUnitIds.length}/{MAX_TEAM_SLOTS})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {Array.from({ length: MAX_TEAM_SLOTS }).map((_, idx) => {
              const id = teamUnitIds[idx];
              const unit = ownedUnits.find((u) => u.instanceId === id);
              if (!unit) {
                return (
                  <div
                    key={idx}
                    className="rounded-2xl border border-dashed border-white/15 bg-slate-900/40 p-3 flex items-center justify-center text-xs text-slate-500 min-h-[82px]"
                  >
                    Slot {idx + 1} livre
                  </div>
                );
              }
              const def = getCharacterDef(unit.characterId);
              const isPlaced = placedTowers.some(
                (t) => t.unitInstanceId === unit.instanceId,
              );
              return (
                <div
                  key={unit.instanceId}
                  className="glass-panel rounded-2xl p-3 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-white truncate">
                        {def.name}
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {def.faction} ·{' '}
                        <span className="text-amber-300 font-bold">
                          {'★'.repeat(unit.starLevel)}
                        </span>
                      </div>
                    </div>
                    <span
                      className="w-3 h-3 rounded-full shrink-0 mt-1"
                      style={{ backgroundColor: def.primaryColor }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isPlaced}
                    onClick={() => onToggleTeamMember(unit.instanceId)}
                    className="min-h-[34px] w-full rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-45 text-xs text-slate-200 font-medium cursor-pointer"
                  >
                    {isPlaced ? 'No Tabuleiro' : 'Mover p/ Banco'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Search & Filters */}
        <div className="space-y-2.5">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar Pokémon ou #Dex..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-slate-900/80 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="flex flex-col md:flex-row md:items-center gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              {classes.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassFilter(cls)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    classFilter === cls
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 md:ml-auto">
              {factions.map((fac) => (
                <button
                  key={fac}
                  type="button"
                  onClick={() => setFactionFilter(fac)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    factionFilter === fac
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {fac}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Owned Units & Captured Recruits Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pb-6">
          {filteredUnits.map((unit) => {
            const def = getCharacterDef(unit.characterId);
            const inTeam = teamUnitIds.includes(unit.instanceId);
            const isPlaced = placedTowers.some(
              (t) => t.unitInstanceId === unit.instanceId,
            );
            const hasCustomGlb = Boolean(customGlbs[def.id]);
            const promoteCost =
              unit.starLevel === 1 ? 75 : unit.starLevel === 2 ? 140 : 0;

            return (
              <article
                key={unit.instanceId}
                className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {def.dexNumber && (
                          <span className="font-mono-num text-xs text-slate-400">
                            #{String(def.dexNumber).padStart(3, '0')}
                          </span>
                        )}
                        <h3 className="font-display text-lg font-bold text-white">
                          {def.name}
                        </h3>
                        <span className="text-xs font-bold text-amber-300">
                          {'★'.repeat(unit.starLevel)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300 flex flex-wrap items-center gap-1.5 mt-0.5">
                        {def.elementLabel && (
                          <>
                            <span className="text-white/85 font-medium">
                              {def.elementLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span style={{ color: CLASS_META[def.unitClass].color }}>
                          {def.unitClass}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: FACTION_META[def.faction].color }}>
                          {def.faction}
                        </span>
                        {unit.capturedFromWave && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300">
                              Capturado na Onda {unit.capturedFromWave}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center border border-white/15 shrink-0"
                      style={{ backgroundColor: `${def.primaryColor}25` }}
                    >
                      <Shield
                        className="w-5 h-5"
                        style={{ color: def.primaryColor }}
                      />
                    </div>
                  </div>

                  {/* Stats & Skills */}
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center bg-slate-950/45 rounded-xl p-2 border border-white/5">
                    <div>
                      <div className="text-[10px] text-slate-400">Dano</div>
                      <div className="font-mono-num text-sm font-bold text-white">
                        {Math.round(
                          def.baseDamage *
                            (unit.starLevel === 1
                              ? 1
                              : unit.starLevel === 2
                                ? 1.55
                                : 2.35),
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Cadência</div>
                      <div className="font-mono-num text-sm font-bold text-white">
                        {def.attackSpeed}/s
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Alcance</div>
                      <div className="font-mono-num text-sm font-bold text-white">
                        {computeEffectiveUnitStats(def, unit.starLevel, []).range}m
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 text-xs text-slate-300 space-y-1">
                    <div>
                      <strong className="text-white">
                        {def.basicAttackName}
                      </strong>{' '}
                      · Especial:{' '}
                      <strong className="text-emerald-300">
                        {def.specialAttackName}
                      </strong>
                    </div>
                    <p className="text-slate-400 leading-snug">
                      {def.specialDescription}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={
                      isPlaced || (!inTeam && teamUnitIds.length >= MAX_TEAM_SLOTS)
                    }
                    onClick={() => onToggleTeamMember(unit.instanceId)}
                    className={`flex-1 min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      inTeam
                        ? 'bg-sky-500/20 border border-sky-400/40 text-sky-200 disabled:opacity-50'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:bg-slate-800 disabled:text-slate-500'
                    }`}
                  >
                    {inTeam ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{isPlaced ? 'Em Jogo' : 'No Time'}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Escalar</span>
                      </>
                    )}
                  </button>

                  {unit.starLevel < 3 && (
                    <button
                      type="button"
                      disabled={gold < promoteCost}
                      onClick={() => onPromoteUnit(unit.instanceId)}
                      className="min-h-[42px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                      <span className="font-mono-num">{promoteCost}g</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenUnitInStudio(def.id)}
                    className="min-h-[42px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                    <span>{hasCustomGlb ? '.GLB Ativo' : 'Modelo .GLB'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};
