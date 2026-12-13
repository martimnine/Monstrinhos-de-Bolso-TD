import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  Play,
  RotateCcw,
  Upload,
  Sparkles,
  Box,
  Search,
  Save,
  Users,
  Gamepad2,
  Map as MapIcon,
} from 'lucide-react';
import { CHARACTER_ROSTER, CLASS_META, STAGE_ORDER, STAGES } from '../../game/constants';
import { computeEffectiveUnitStats, getCharacterDef } from '../../game/rules';
import {
  generateSampleBulbasaurGlb,
  parseGlbArrayBuffer,
} from '../../three/glbManager';
import type {
  AnimationClipName,
  GlbCustomAsset,
  OwnedUnit,
  StageId,
  UnitAnimState,
} from '../../types/game';
import { GlbStudioPreview } from '../three/GlbStudioPreview';

interface GlbStudioViewProps {
  isSoftwareGl: boolean;
  selectedCharacterId: string;
  selectedStageId: StageId;
  customGlbs: Record<string, GlbCustomAsset>;
  savedSkinIds: string[];
  teamUnitIds: string[];
  ownedUnits: OwnedUnit[];
  onSelectCharacter: (characterId: string) => void;
  onSelectStageId: (stageId: StageId) => void;
  onAssignGlb: (asset: GlbCustomAsset) => void;
  onSaveSkin: (id: string) => Promise<void>;
  onSaveAllSkins: () => Promise<void>;
  onResetGlb: (id: string) => void;
  onSendToTeam: (characterId: string) => { ok: boolean; message: string };
  onGoToPlay: () => void;
}

const REQUIRED_CLIPS: AnimationClipName[] = [
  'Idle',
  'Walk',
  'Attack_Basic',
  'Attack_Special',
  'Evolve_Up',
  'Faint',
];

type ModelStatusFilter = 'all' | 'custom' | 'default';

export const GlbStudioView: React.FC<GlbStudioViewProps> = ({
  isSoftwareGl,
  selectedCharacterId,
  selectedStageId,
  customGlbs,
  savedSkinIds,
  teamUnitIds,
  ownedUnits,
  onSelectCharacter,
  onSelectStageId,
  onAssignGlb,
  onSaveSkin,
  onSaveAllSkins,
  onResetGlb,
  onSendToTeam,
  onGoToPlay,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [studioMode, setStudioMode] = useState<'characters' | 'maps'>('characters');
  const [previewAnimState, setPreviewAnimState] =
    useState<UnitAnimState>('Idle');
  const [forcedClipName, setForcedClipName] = useState<string | null>(null);
  const [animNonce, setAnimNonce] = useState(0);
  const [loadingMsg, setLoadingMsg] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [elementFilter, setElementFilter] = useState<string>('Todos');
  const [modelStatusFilter, setModelStatusFilter] =
    useState<ModelStatusFilter>('all');

  const character = getCharacterDef(selectedCharacterId);
  const stageDef = STAGES[selectedStageId];

  const activeTargetId = studioMode === 'characters' ? character.id : selectedStageId;
  const assignedAsset = customGlbs[activeTargetId];
  const isCurrentSkinSaved = Boolean(
    assignedAsset && savedSkinIds.includes(activeTargetId),
  );
  const loadedIds = Object.keys(customGlbs);
  const loadedCount = loadedIds.length;
  const unsavedCount = loadedIds.filter(
    (id) => !savedSkinIds.includes(id),
  ).length;

  const isInTeam = useMemo(() => {
    if (studioMode === 'maps') return false;
    const owned = ownedUnits.find((u) => u.characterId === character.id);
    return Boolean(owned && teamUnitIds.includes(owned.instanceId));
  }, [studioMode, ownedUnits, teamUnitIds, character.id]);

  const elementOptions = useMemo(() => {
    const seen = new Set<string>();
    for (const char of CHARACTER_ROSTER) {
      if (char.elementLabel) seen.add(char.elementLabel);
    }
    return ['Todos', ...Array.from(seen)];
  }, []);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CHARACTER_ROSTER.filter((char) => {
      if (elementFilter !== 'Todos' && char.elementLabel !== elementFilter) {
        return false;
      }
      const hasCustom = Boolean(customGlbs[char.id]);
      if (modelStatusFilter === 'custom' && !hasCustom) return false;
      if (modelStatusFilter === 'default' && hasCustom) return false;

      if (!q) return true;
      const dexText = char.dexNumber
        ? `#${String(char.dexNumber).padStart(3, '0')}`
        : '';
      return (
        char.name.toLowerCase().includes(q) ||
        dexText.includes(q) ||
        String(char.dexNumber ?? '').includes(q) ||
        (char.elementLabel ?? '').toLowerCase().includes(q)
      );
    });
  }, [searchQuery, elementFilter, modelStatusFilter, customGlbs]);

  const filteredStages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STAGE_ORDER.filter((id) => {
      const st = STAGES[id];
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        st.subtitle.toLowerCase().includes(q) ||
        st.shortName.toLowerCase().includes(q)
      );
    });
  }, [searchQuery]);

  const handleArrayBuffer = async (buffer: ArrayBuffer, fileName: string) => {
    setErrorMsg(null);
    setLoadingMsg(`Analisando ${fileName}...`);
    try {
      const objectUrl = URL.createObjectURL(new Blob([buffer]));
      const parsed = await parseGlbArrayBuffer(buffer, objectUrl);
      onAssignGlb({
        characterId: activeTargetId,
        fileName,
        objectUrl,
        buffer,
        detectedClips: parsed.detectedClips,
        hasSpawnPoint: parsed.hasSpawnPoint,
        spawnPointLocal: parsed.spawnPointLocal,
        normalizedScale: parsed.normalizedScale,
      });
      setForcedClipName(null);
      setPreviewAnimState('Idle');
      setAnimNonce((n) => n + 1);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Falha ao ler .GLB: ${err.message}`
          : 'Arquivo .GLB inválido ou corrompido.',
      );
    } finally {
      setLoadingMsg(null);
    }
  };

  const handleFileChange = async (file?: File | null) => {
    if (!file) return;
    const buffer = await file.arrayBuffer();
    await handleArrayBuffer(buffer, file.name);
  };

  const handleLoadSampleBulbasaur = async () => {
    setErrorMsg(null);
    setLoadingMsg('Gerando bulbasaur_tower_defense.glb...');
    try {
      const buffer = await generateSampleBulbasaurGlb();
      await handleArrayBuffer(buffer, 'bulbasaur_tower_defense.glb');
    } catch {
      setErrorMsg('Não foi possível gerar o modelo de exemplo.');
      setLoadingMsg(null);
    }
  };

  const handleDownloadSampleGlb = async () => {
    try {
      const buffer = await generateSampleBulbasaurGlb();
      const blob = new Blob([buffer], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bulbasaur_tower_defense.glb';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg('Falha ao baixar o arquivo .glb de exemplo.');
    }
  };

  const triggerClipPlay = (clipName: string, mappedRole: AnimationClipName | null) => {
    setForcedClipName(clipName);
    if (mappedRole) {
      setPreviewAnimState(mappedRole === 'Run' ? 'Walk' : mappedRole);
    }
    setAnimNonce((n) => n + 1);
  };

  return (
    <div className="fixed inset-0 z-30 pt-16 pb-20 px-3 sm:px-4 md:px-6 flex flex-col bg-slate-950/90 backdrop-blur-md overflow-y-auto">
      {/* Top Header Bar */}
      <div className="max-w-7xl mx-auto w-full flex flex-wrap items-center justify-between gap-3 py-3 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-bold text-lg sm:text-xl text-white">
              Estúdio .GLB & Skins
            </h1>
            <p className="text-xs text-slate-400">
              Gerencie modelos 3D (.glb), animações e mapas personalizados
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {loadedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                void onSaveAllSkins();
                setSaveNotice(
                  `Todas as ${loadedCount} skins foram salvas com sucesso!`,
                );
                setTimeout(() => setSaveNotice(null), 3500);
              }}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-300 font-semibold text-xs flex items-center gap-2 cursor-pointer transition-all"
            >
              <Save className="w-4 h-4" />
              <span>
                Salvar Todas ({loadedCount}
                {unsavedCount > 0 ? ` · ${unsavedCount} novas` : ''})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onGoToPlay}
            className="min-h-[42px] px-5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-xs flex items-center gap-2 cursor-pointer shadow-md shadow-sky-500/25 transition-all"
          >
            <Gamepad2 className="w-4 h-4 fill-current" />
            <span>Voltar ao Jogo</span>
          </button>
        </div>
      </div>

      {/* Mode Toggle Tabs */}
      <div className="max-w-7xl mx-auto w-full pt-3 pb-1 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setStudioMode('characters')}
          className={`min-h-[40px] px-4 rounded-xl font-display font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
            studioMode === 'characters'
              ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/25'
              : 'glass-panel text-slate-300 hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Elenco Pokémon (46)</span>
        </button>

        <button
          type="button"
          onClick={() => setStudioMode('maps')}
          className={`min-h-[40px] px-4 rounded-xl font-display font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
            studioMode === 'maps'
              ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/25'
              : 'glass-panel text-slate-300 hover:text-white'
          }`}
        >
          <MapIcon className="w-4 h-4" />
          <span>Mapas da Jornada (15)</span>
        </button>
      </div>

      {/* Main Studio Body Grid */}
      <div className="max-w-7xl mx-auto w-full flex-1 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
        {/* Left Sidebar: Selector List */}
        <div className="lg:col-span-4 flex flex-col gap-3 glass-panel rounded-2xl p-4 min-h-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                studioMode === 'characters'
                  ? 'Buscar Pokémon por nome ou tipo...'
                  : 'Buscar mapa por setor ou nome...'
              }
              className="w-full bg-slate-900/80 border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          {studioMode === 'characters' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0">
              {elementOptions.map((elem) => (
                <button
                  key={elem}
                  type="button"
                  onClick={() => setElementFilter(elem)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer transition-all ${
                    elementFilter === elem
                      ? 'bg-cyan-400 text-slate-950 font-bold'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {elem}
                </button>
              ))}
            </div>
          )}

          {/* Selector Items List */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {studioMode === 'characters' ? (
              filteredRoster.map((char) => {
                const isSelected = char.id === selectedCharacterId;
                const hasGlb = Boolean(customGlbs[char.id]);
                const isSaved = savedSkinIds.includes(char.id);
                const classMeta = CLASS_META[char.unitClass];

                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => onSelectCharacter(char.id)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-500/25 border-cyan-400 shadow-md shadow-cyan-500/20'
                        : 'bg-slate-900/60 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-[11px] text-slate-400">
                          #{String(char.dexNumber ?? 0).padStart(3, '0')}
                        </span>
                        <span className="font-display font-bold text-xs text-white truncate">
                          {char.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: classMeta.color }}
                        />
                        <span className="text-[11px] text-slate-400 truncate">
                          {char.elementLabel ?? char.unitClass}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-1.5">
                      {hasGlb && (
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                            isSaved
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : 'bg-amber-500/25 text-amber-300'
                          }`}
                        >
                          {isSaved ? '.GLB Salvo' : '.GLB'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            ) : (
              filteredStages.map((stageId) => {
                const st = STAGES[stageId];
                const isSelected = stageId === selectedStageId;
                const hasGlb = Boolean(customGlbs[stageId]) || Boolean(st.defaultGlbUrl);

                return (
                  <button
                    key={stageId}
                    type="button"
                    onClick={() => onSelectStageId(stageId)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-500/25 border-cyan-400 shadow-md shadow-cyan-500/20'
                        : 'bg-slate-900/60 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-sky-500/20 text-sky-300 font-bold">
                          Ato {st.actNumber}
                        </span>
                        <span className="font-display font-bold text-xs text-white truncate">
                          {st.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-1">
                        {st.subtitle} · {st.waves.length} Ondas
                      </p>
                    </div>

                    <div className="shrink-0">
                      {hasGlb && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md font-bold bg-cyan-500/25 text-cyan-300">
                          {customGlbs[stageId] ? 'Custom GLB' : 'Default GLB'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Studio Inspector & 3D Preview */}
        <div className="lg:col-span-8 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
          {/* Left Sub-Column: 3D Preview & Controls */}
          <div className="lg:col-span-6 flex flex-col gap-3 min-h-0">
            <div className="relative w-full h-64 sm:h-72 rounded-2xl overflow-hidden glass-panel border border-white/15 shadow-inner">
              <GlbStudioPreview
                isSoftwareGl={isSoftwareGl}
                character={character}
                customGlb={assignedAsset}
                previewAnimState={previewAnimState}
                forcedClipName={forcedClipName}
                animNonce={animNonce}
              />
              <div className="absolute top-3 left-3 z-10 glass-panel-soft rounded-xl px-2.5 py-1 text-[11px] font-semibold text-white">
                {studioMode === 'characters' ? character.name : stageDef.name}
              </div>
            </div>

            {/* Upload & Management Actions */}
            <div className="glass-panel rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">
                  Arquivo de Modelo (.GLB / .gltf)
                </span>
                {assignedAsset && (
                  <button
                    type="button"
                    onClick={() => onResetGlb(activeTargetId)}
                    className="text-xs text-rose-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restaurar Padrão</span>
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf"
                className="hidden"
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[46px] px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-cyan-500/25 transition-all"
                >
                  <Upload className="w-4 h-4" />
                  <span>Enviar .GLB</span>
                </button>

                {studioMode === 'characters' && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = onSendToTeam(character.id);
                      setSaveNotice(res.message);
                      setTimeout(() => setSaveNotice(null), 3000);
                    }}
                    className={`min-h-[46px] px-4 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      isInTeam
                        ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                        : 'glass-panel text-white hover:bg-white/10'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>{isInTeam ? 'No Time Ativo' : 'Adicionar ao Time'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void onSaveSkin(activeTargetId)}
                  disabled={!assignedAsset}
                  className={`min-h-[46px] px-4 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-2 transition-all ${
                    assignedAsset
                      ? isCurrentSkinSaved
                        ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/25 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 opacity-50 cursor-not-allowed'
                  }`}
                >
                  {isCurrentSkinSaved ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>Salvo</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Salvar Skin</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {saveNotice && (
              <div className="text-xs text-emerald-200 bg-emerald-500/15 border border-emerald-400/35 rounded-xl p-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>{saveNotice}</span>
              </div>
            )}

            {studioMode === 'characters' && (
              <div className="glass-panel-soft rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-300">
                  Testar modelo de referência{' '}
                  <strong className="text-white">
                    bulbasaur_tower_defense.glb
                  </strong>
                  :
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleLoadSampleBulbasaur()}
                    className="min-h-[40px] px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 text-cyan-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Carregar Exemplo .GLB</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadSampleGlb()}
                    className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar .GLB</span>
                  </button>
                </div>
              </div>
            )}

            {loadingMsg && (
              <div className="text-xs text-cyan-300 px-2">{loadingMsg}</div>
            )}
            {errorMsg && (
              <div className="text-xs text-rose-300 bg-rose-500/15 border border-rose-400/30 rounded-xl p-2.5">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Right Sub-Column: Animation Inspector */}
          <div className="lg:col-span-6 flex flex-col gap-3 min-h-0">
            <div className="glass-panel rounded-2xl p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                  <Box className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Hierarquia & SpawnPoint</span>
                </h3>
                {assignedAsset ? (
                  assignedAsset.hasSpawnPoint ? (
                    <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>SpawnPoint Encontrado</span>
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-amber-300 flex items-center gap-1">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Fallback Automático</span>
                    </span>
                  )
                ) : (
                  <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Modelo Padrão Pronto</span>
                  </span>
                )}
              </div>

              <div className="text-xs text-slate-300 flex flex-wrap gap-x-3 gap-y-1 font-mono-num">
                <span>
                  Escala:{' '}
                  {assignedAsset
                    ? `${assignedAsset.normalizedScale}x`
                    : '1.000x (Normalizada)'}
                </span>
                <span>·</span>
                <span>Base: Y = 0.00</span>
                <span>·</span>
                <span>
                  Spawn:{' '}
                  {assignedAsset
                    ? `(${assignedAsset.spawnPointLocal.join(', ')})`
                    : 'Frontal (+Z)'}
                </span>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-4 flex-1 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base text-white">
                  AnimationClips (
                  {assignedAsset ? assignedAsset.detectedClips.length : 6})
                </h3>
                <span className="text-[11px] text-slate-400">
                  Toque para testar no preview 3D
                </span>
              </div>

              {assignedAsset ? (
                assignedAsset.detectedClips.length === 0 ? (
                  <div className="rounded-xl bg-slate-950/50 border border-white/10 p-4 text-xs text-slate-400">
                    Nenhum AnimationClip encontrado neste .GLB.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {assignedAsset.detectedClips.map((clip) => {
                      const isPlaying = forcedClipName === clip.name;
                      return (
                        <div
                          key={clip.name}
                          className={`rounded-xl p-2.5 flex items-center justify-between gap-3 border transition-colors ${
                            isPlaying
                              ? 'bg-emerald-500/15 border-emerald-400/50'
                              : 'bg-slate-950/50 border-white/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-num text-xs font-bold text-white truncate">
                                {clip.name}
                              </span>
                              <span className="text-[11px] font-mono-num text-slate-400">
                                {clip.duration}s
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {clip.mappedRole
                                ? `Mapeado para: ${clip.mappedRole}`
                                : 'Clip adicional'}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              triggerClipPlay(clip.name, clip.mappedRole)
                            }
                            className="min-h-[42px] px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Tocar</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="space-y-2">
                  {REQUIRED_CLIPS.map((clipName) => {
                    const isPlaying =
                      forcedClipName === clipName ||
                      (!forcedClipName && previewAnimState === clipName);
                    return (
                      <div
                        key={clipName}
                        className={`rounded-xl p-2.5 flex items-center justify-between gap-3 border ${
                          isPlaying
                            ? 'bg-emerald-500/15 border-emerald-400/50'
                            : 'bg-slate-950/50 border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-mono-num text-xs font-bold text-white">
                            {clipName}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Animação padrão pronta
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => triggerClipPlay(clipName, clipName)}
                          className="min-h-[42px] px-3.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Tocar</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
