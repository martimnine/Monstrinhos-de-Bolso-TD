import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gamepad2, Users, Box } from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { TacticalBoardScene } from './components/three/TacticalBoardScene';
import { GameHud } from './components/ui/GameHud';
import { GameModals } from './components/ui/GameModals';
import { GlbStudioView } from './components/ui/GlbStudioView';
import { RosterView } from './components/ui/RosterView';
import { TitleScreen } from './components/ui/TitleScreen';
import { RouteMapModal } from './components/ui/RouteMapModal';
import {
  CHARACTER_ROSTER,
  INITIAL_CAPTURE_CHARGES,
  INITIAL_GOLD,
  INITIAL_LIVES,
  MAX_TEAM_SLOTS,
  STAGE_ORDER,
  STAGES,
  STARTER_CHARACTER_IDS,
  WAVES,
} from './game/constants';
import {
  applyUnitXp,
  canCaptureEnemy,
  computeActiveSynergies,
  computeDamageAgainstEnemy,
  computeEffectiveUnitStats,
  computeSupportAuraForSlot,
  createEnemyForWave,
  getAttackEffectiveness,
  getCharacterDef,
  isValidTowerPlacement,
  samplePathPosition,
  selectTargetEnemy,
} from './game/rules';
import {
  deleteGlbSkin,
  loadSavedGlbSkins,
  saveAllGlbSkins,
  saveGlbSkin,
} from './three/glbStorage';
import {
  generateSampleBulbasaurGlb,
  parseGlbArrayBuffer,
} from './three/glbManager';
import { detectSoftwareGl } from './three/softwareGl';
import type {
  EnemyInstance,
  EnemyKind,
  GameStatus,
  GlbCustomAsset,
  MentorMessage,
  OwnedUnit,
  ParticleBurst,
  PlacedTower,
  ProjectileInstance,
  ScreenTab,
  StageId,
  TargetingMode,
} from './types/game';

interface SpawnQueueItem {
  kind: EnemyKind;
  delay: number;
}

interface SimState {
  stageId: StageId;
  placedTowers: PlacedTower[];
  ownedUnits: OwnedUnit[];
  enemies: EnemyInstance[];
  projectiles: ProjectileInstance[];
  particles: ParticleBurst[];
  spawnQueue: SpawnQueueItem[];
  spawnTimer: number;
  waveActive: boolean;
  waveIndex: number;
  gold: number;
  lives: number;
  captureCharges: number;
  capturedCount: number;
  nextUid: number;
}

function createInitialOwnedUnits(): OwnedUnit[] {
  return CHARACTER_ROSTER.filter((c) => !c.isCapturableArchetype).map(
    (def, idx) => ({
      instanceId: `unit-${idx + 1}`,
      characterId: def.id,
      starLevel: 1,
      xp: 0,
      xpToNext: 100,
    }),
  );
}

function createInitialTeamIds(units: OwnedUnit[]): string[] {
  return STARTER_CHARACTER_IDS.map(
    (charId) => units.find((u) => u.characterId === charId)?.instanceId ?? '',
  ).filter(Boolean);
}

export default function App() {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [status, setStatus] = useState<GameStatus>(
    autostart ? 'playing' : 'title',
  );
  const [stageId, setStageId] = useState<StageId>('map-1');
  const [maxUnlockedIndex, setMaxUnlockedIndex] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const raw = localStorage.getItem('bastion_max_unlocked_index');
    return raw ? parseInt(raw, 10) || 0 : 0;
  });
  const [showRouteMapModal, setShowRouteMapModal] = useState(false);
  const [studioStageId, setStudioStageId] = useState<StageId>('map-1');
  const [activeTab, setActiveTab] = useState<ScreenTab>('play');
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [muted, setMuted] = useState(false);
  const [mentorEnabled, setMentorEnabled] = useState(true);
  const [mentorMessage, setMentorMessage] = useState<MentorMessage | null>(
    null,
  );
  const [recruitMode, setRecruitMode] = useState(false);
  const [cameraPresetNonce, setCameraPresetNonce] = useState(0);

  const initialUnits = useMemo(() => createInitialOwnedUnits(), []);
  const [ownedUnits, setOwnedUnits] = useState<OwnedUnit[]>(initialUnits);
  const [teamUnitIds, setTeamUnitIds] = useState<string[]>(() =>
    createInitialTeamIds(initialUnits),
  );
  const [placedTowers, setPlacedTowers] = useState<PlacedTower[]>([]);
  const [enemies, setEnemies] = useState<EnemyInstance[]>([]);
  const [projectiles, setProjectiles] = useState<ProjectileInstance[]>([]);
  const [particles, setParticles] = useState<ParticleBurst[]>([]);
  const [waveIndex, setWaveIndex] = useState(0);
  const [waveActive, setWaveActive] = useState(false);
  const [gold, setGold] = useState(INITIAL_GOLD);
  const [lives, setLives] = useState(INITIAL_LIVES);
  const [captureCharges, setCaptureCharges] = useState(
    INITIAL_CAPTURE_CHARGES,
  );
  const [capturedCount, setCapturedCount] = useState(0);

  const [selectedTeamUnitId, setSelectedTeamUnitId] = useState<string | null>(
    () => createInitialTeamIds(initialUnits)[0] ?? null,
  );
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);

  const [customGlbs, setCustomGlbs] = useState<Record<string, GlbCustomAsset>>(
    {},
  );
  const [savedSkinIds, setSavedSkinIds] = useState<string[]>([]);
  const [studioCharacterId, setStudioCharacterId] = useState('bulbasaur');
  const [autoWave, setAutoWave] = useState(false);

  const mentorTriggeredRef = useRef({
    firstMatch: false,
    lowHpCapture: false,
    firstSynergyOrEvolve: false,
    waveThreatIds: new Set<number>(),
  });

  const spawnPointsRef = useRef<Record<string, [number, number, number]>>({});
  const lastSyncTimeRef = useRef(0);

  const simRef = useRef<SimState>({
    stageId: 'firered-room',
    placedTowers: [],
    ownedUnits: initialUnits,
    enemies: [],
    projectiles: [],
    particles: [],
    spawnQueue: [],
    spawnTimer: 0,
    waveActive: false,
    waveIndex: 0,
    gold: INITIAL_GOLD,
    lives: INITIAL_LIVES,
    captureCharges: INITIAL_CAPTURE_CHARGES,
    capturedCount: 0,
    nextUid: 100,
  });

  const pushMentor = useCallback(
    (msg: Omit<MentorMessage, 'id'>) => {
      if (!mentorEnabled) return;
      setMentorMessage({
        ...msg,
        id: `mentor-${Date.now()}-${Math.random()}`,
      });
    },
    [mentorEnabled],
  );

  const handleDismissMentor = useCallback(() => {
    setMentorMessage(null);
  }, []);

  // Sync body[data-state]
  useEffect(() => {
    document.body.dataset.state =
      status === 'victory' ? 'gameover' : status;
  }, [status]);

  // Hydrate saved .GLB skins from IndexedDB + load bundled Bulbasaur .GLB default
  useEffect(() => {
    let active = true;
    loadSavedGlbSkins().then(async (saved) => {
      if (!active) return;
      const ids = Object.keys(saved);
      if (ids.length > 0) {
        setCustomGlbs((prev) => ({ ...saved, ...prev }));
        setSavedSkinIds(ids);
      }
      if (!saved['bulbasaur']) {
        try {
          const buffer = await generateSampleBulbasaurGlb();
          const objectUrl = URL.createObjectURL(
            new Blob([buffer], { type: 'model/gltf-binary' }),
          );
          const parsed = await parseGlbArrayBuffer(buffer, objectUrl);
          if (!active) return;
          setCustomGlbs((prev) => {
            if (prev['bulbasaur']) return prev;
            return {
              ...prev,
              bulbasaur: {
                characterId: 'bulbasaur',
                fileName: 'bulbasaur_tower_defense.glb',
                objectUrl,
                buffer,
                detectedClips: parsed.detectedClips,
                hasSpawnPoint: parsed.hasSpawnPoint,
                spawnPointLocal: parsed.spawnPointLocal,
                normalizedScale: parsed.normalizedScale,
              },
            };
          });
        } catch {
          // Keep procedural fallback if fetch/parse fails
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Trigger opening Prof. Carvalho note when entering 'playing'
  useEffect(() => {
    if (
      status === 'playing' &&
      !mentorTriggeredRef.current.firstMatch &&
      mentorEnabled
    ) {
      mentorTriggeredRef.current.firstMatch = true;
      const stageName = STAGES[simRef.current.stageId].name;
      pushMentor({
        title: stageName,
        text: 'Escolha um Pokémon na barra abaixo e toque em uma área livre do piso para posicioná-lo!',
        expression: 'neutral',
      });
    }
  }, [status, mentorEnabled, pushMentor]);

  const syncUiFromSim = useCallback((force = false) => {
    const now = performance.now();
    if (!force && !isSoftwareGl && now - lastSyncTimeRef.current < 45) {
      return;
    }
    lastSyncTimeRef.current = now;
    const s = simRef.current;
    setPlacedTowers([...s.placedTowers]);
    setOwnedUnits([...s.ownedUnits]);
    setEnemies([...s.enemies]);
    setProjectiles([...s.projectiles]);
    setParticles([...s.particles]);
    setWaveActive(s.waveActive);
    setWaveIndex(s.waveIndex);
    setGold(s.gold);
    setLives(s.lives);
    setCaptureCharges(s.captureCharges);
    setCapturedCount(s.capturedCount);
  }, [isSoftwareGl]);

  const handleStartGame = useCallback(() => {
    soundEngine.playTap();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setStatus('playing');
    setActiveTab('play');
  }, []);

  const handleRestartGame = useCallback(
    (targetStageId: StageId = stageId) => {
      soundEngine.playTap();
      const freshUnits = createInitialOwnedUnits();
      const freshTeam = createInitialTeamIds(freshUnits);

      simRef.current = {
        stageId: targetStageId,
        placedTowers: [],
        ownedUnits: freshUnits,
        enemies: [],
        projectiles: [],
        particles: [],
        spawnQueue: [],
        spawnTimer: 0,
        waveActive: false,
        waveIndex: 0,
        gold: INITIAL_GOLD,
        lives: INITIAL_LIVES,
        captureCharges: INITIAL_CAPTURE_CHARGES,
        capturedCount: 0,
        nextUid: 100,
      };

      mentorTriggeredRef.current = {
        firstMatch: true,
        lowHpCapture: false,
        firstSynergyOrEvolve: false,
        waveThreatIds: new Set<number>(),
      };

      setTeamUnitIds(freshTeam);
      setSelectedTeamUnitId(freshTeam[0] ?? null);
      setSelectedSlotId(null);
      setRecruitMode(false);
      setAutoWave(false);
      if (status !== 'title') {
        setStatus('playing');
        setActiveTab('play');
      }
      syncUiFromSim(true);
    },
    [stageId, status, syncUiFromSim],
  );

  const handleSelectStage = useCallback(
    (nextStageId: StageId) => {
      if (nextStageId === stageId) return;
      soundEngine.playTap();
      setStageId(nextStageId);
      setMentorMessage(null);
      setCameraPresetNonce((n) => n + 1);
      handleRestartGame(nextStageId);
    },
    [stageId, handleRestartGame],
  );

  const handleAdvanceToNextStage = useCallback(() => {
    const currentIdx = STAGE_ORDER.indexOf(stageId);
    const nextIdx = currentIdx + 1;
    if (nextIdx < STAGE_ORDER.length) {
      const nextId = STAGE_ORDER[nextIdx];
      soundEngine.playTap();
      setStageId(nextId);
      setMentorMessage(null);
      setCameraPresetNonce((n) => n + 1);
      simRef.current.stageId = nextId;
      simRef.current.enemies = [];
      simRef.current.projectiles = [];
      simRef.current.particles = [];
      simRef.current.spawnQueue = [];
      simRef.current.spawnTimer = 0;
      simRef.current.waveActive = false;
      simRef.current.waveIndex = 0;
      setStatus('playing');
      setActiveTab('play');
      setAutoWave(false);
      syncUiFromSim(true);
    }
  }, [stageId, syncUiFromSim]);

  // Keyboard shortcuts (Enter/Space on Title, Esc/P for Pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (status === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleStartGame();
      } else if (
        (status === 'playing' || status === 'paused') &&
        (e.key === 'Escape' || e.key.toLowerCase() === 'p')
      ) {
        e.preventDefault();
        setStatus((prev) => (prev === 'playing' ? 'paused' : 'playing'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [status, handleStartGame]);

  const synergies = useMemo(
    () => computeActiveSynergies(placedTowers),
    [placedTowers],
  );

  const capturableEnemyCount = useMemo(
    () => enemies.filter((e) => canCaptureEnemy(e, captureCharges)).length,
    [enemies, captureCharges],
  );

  const handleSelectTower = useCallback((slotId: string) => {
    setSelectedSlotId((prev) => {
      if (prev === slotId) {
        soundEngine.playRecall();
        return null;
      }
      soundEngine.playTap();
      return slotId;
    });
  }, []);

  const handlePlaceTowerAt = useCallback(
    (x: number, z: number) => {
      const s = simRef.current;
      if (!selectedTeamUnitId) return;

      const alreadyPlaced = s.placedTowers.some(
        (t) => t.unitInstanceId === selectedTeamUnitId,
      );
      if (alreadyPlaced) return;

      const check = isValidTowerPlacement(x, z, s.placedTowers, s.stageId);
      if (!check.valid) {
        soundEngine.playError();
        pushMentor({
          title: 'Local Bloqueado',
          text:
            check.reason === 'path'
              ? 'Não é possível posicionar sobre a trilha! Escolha um espaço livre ao lado do caminho.'
              : check.reason === 'tower'
                ? 'Muito perto de outro Pokémon! Deixe um pequeno espaço entre as unidades.'
                : s.stageId === 'bloons-meadow'
                  ? 'Escolha um espaço livre no gramado verde, fora do lago e das árvores.'
                  : 'Escolha uma área de piso livre, longe dos obstáculos e das bordas do cenário.',
          expression: 'alert',
        });
        return;
      }

      const unit = s.ownedUnits.find(
        (u) => u.instanceId === selectedTeamUnitId,
      );
      if (!unit) return;
      const def = getCharacterDef(unit.characterId);
      if (s.gold < def.cost) {
        soundEngine.playError();
        pushMentor({
          title: 'Ouro Insuficiente',
          text: `Você precisa de ${def.cost} de ouro para posicionar ${def.name}. Derrote inimigos ou inicie a onda!`,
          expression: 'alert',
        });
        return;
      }

      s.gold -= def.cost;
      const towerId = `tw-${s.nextUid++}`;
      const yGround = s.stageId === 'bloons-meadow' ? 0.08 : 0.02;
      const newTower: PlacedTower = {
        slotId: towerId,
        x,
        y: yGround,
        z,
        unitInstanceId: unit.instanceId,
        characterId: def.id,
        cooldown: 0.15,
        energy: 0,
        animState: 'Idle',
        animNonce: 1,
        facingYaw: 0,
        evolveAnimTimer: 0,
        targeting: 'first',
      };
      s.placedTowers = [...s.placedTowers, newTower];

      s.particles.push({
        id: `pt-${s.nextUid++}`,
        x,
        y: yGround + 0.35,
        z,
        color: def.primaryColor,
        age: 0,
        duration: 0.55,
        scale: 1.1,
        kind: 'evolve',
      });

      soundEngine.playPlace();
      setSelectedSlotId(towerId);

      // Select next unplaced team unit automatically for smooth 1-hand play
      const nextUnplaced = teamUnitIds.find(
        (id) => !s.placedTowers.some((t) => t.unitInstanceId === id),
      );
      setSelectedTeamUnitId(nextUnplaced ?? null);

      // Check synergy activation for Mentor celebration
      const nextSynergies = computeActiveSynergies(s.placedTowers);
      const activeSyn = nextSynergies.find((syn) => syn.tier >= 2);
      if (activeSyn && !mentorTriggeredRef.current.firstSynergyOrEvolve) {
        mentorTriggeredRef.current.firstSynergyOrEvolve = true;
        pushMentor({
          title: `Estilo ${activeSyn.faction} ativo!`,
          text: `Boa formação! Com ${activeSyn.count} aliados de ${activeSyn.faction}, a equipe ganhou ${activeSyn.bonusLabel}.`,
          expression: 'excited',
        });
      }

      syncUiFromSim(true);
    },
    [selectedTeamUnitId, teamUnitIds, pushMentor, syncUiFromSim],
  );

  const handleStartWave = useCallback(() => {
    const s = simRef.current;
    const stageWaves = STAGES[s.stageId].waves;
    if (s.waveActive || s.waveIndex >= stageWaves.length) return;

    const waveDef = stageWaves[s.waveIndex];
    const queue: SpawnQueueItem[] = [];
    for (const group of waveDef.groups) {
      for (let i = 0; i < group.count; i++) {
        queue.push({ kind: group.kind, delay: i === 0 ? 0.35 : group.interval });
      }
    }

    s.spawnQueue = queue;
    s.spawnTimer = 0.25;
    s.waveActive = true;
    soundEngine.playWaveStart();

    if (
      (waveDef.isBossWave || waveDef.waveNumber >= 2) &&
      !mentorTriggeredRef.current.waveThreatIds.has(waveDef.waveNumber)
    ) {
      mentorTriggeredRef.current.waveThreatIds.add(waveDef.waveNumber);
      pushMentor({
        title: `Onda ${waveDef.waveNumber}: ${waveDef.title}`,
        text: `${waveDef.threatNote} Dica: ${waveDef.recommendedClass} (${waveDef.recommendedFaction}).`,
        expression: 'alert',
      });
    }

    syncUiFromSim(true);
  }, [pushMentor, syncUiFromSim]);

  const handleCaptureEnemy = useCallback(
    (enemyId: string) => {
      const s = simRef.current;
      const target = s.enemies.find((e) => e.id === enemyId);
      if (!target) return;

      if (!canCaptureEnemy(target, s.captureCharges)) {
        if (recruitMode && !target.fainting && !target.captured) {
          soundEngine.playCaptureAttempt(false);
          pushMentor({
            title:
              target.kind === 'boss'
                ? 'Chefe Imune à Captura!'
                : 'Ainda está muito forte!',
            text:
              target.kind === 'boss'
                ? `${target.name} é um chefe e não pode ser capturado diretamente.`
                : `Enfraqueça ${target.name} até 25% de vida ou menos antes de lançar o recrutamento.`,
            expression: 'alert',
          });
        }
        return;
      }

      s.captureCharges -= 1;
      s.capturedCount += 1;
      target.captured = true;
      target.fainting = true;
      target.faintTimer = 0.35;

      const recruitId = `unit-cap-${s.nextUid++}`;
      const recruited: OwnedUnit = {
        instanceId: recruitId,
        characterId: target.characterDefId,
        starLevel: 1,
        xp: 0,
        xpToNext: 100,
        capturedFromWave: s.waveIndex + 1,
      };
      s.ownedUnits = [...s.ownedUnits, recruited];
      s.particles.push({
        id: `pt-cap-${s.nextUid++}`,
        x: target.x,
        y: target.y + 0.5,
        z: target.z,
        color: '#facc15',
        age: 0,
        duration: 0.75,
        scale: 1.5,
        kind: 'capture',
      });

      soundEngine.playCaptureAttempt(true);
      setRecruitMode(false);

      const recDef = getCharacterDef(recruited.characterId);
      pushMentor({
        title: 'Recrutamento Concluído!',
        text: `${recDef.name} foi enviado para o seu Banco no Elenco. Você pode escalá-lo no time a qualquer momento!`,
        expression: 'excited',
      });

      syncUiFromSim(true);
    },
    [recruitMode, pushMentor, syncUiFromSim],
  );

  const handlePromoteUnit = useCallback(
    (instanceId: string) => {
      const s = simRef.current;
      const idx = s.ownedUnits.findIndex((u) => u.instanceId === instanceId);
      if (idx < 0) return;
      const unit = s.ownedUnits[idx];
      if (unit.starLevel >= 3) return;
      const cost = unit.starLevel === 1 ? 75 : 140;
      if (s.gold < cost) return;

      s.gold -= cost;
      const nextStar = (unit.starLevel + 1) as 1 | 2 | 3;
      s.ownedUnits[idx] = {
        ...unit,
        starLevel: nextStar,
        xp: 0,
      };

      const tower = s.placedTowers.find((t) => t.unitInstanceId === instanceId);
      if (tower) {
        tower.animState = 'Evolve_Up';
        tower.animNonce += 1;
        tower.evolveAnimTimer = 1.05;
        s.particles.push({
          id: `pt-evo-${s.nextUid++}`,
          x: tower.x,
          y: tower.y + 0.45,
          z: tower.z,
          color: '#facc15',
          age: 0,
          duration: 0.85,
          scale: 1.6,
          kind: 'evolve',
        });
      }

      soundEngine.playEvolve();

      if (!mentorTriggeredRef.current.firstSynergyOrEvolve) {
        mentorTriggeredRef.current.firstSynergyOrEvolve = true;
        const def = getCharacterDef(unit.characterId);
        pushMentor({
          title: `${def.name} evoluiu para ${nextStar}★!`,
          text: `${def.name} ficou mais forte! Seu dano e velocidade de ataque subiram bastante.`,
          expression: 'excited',
        });
      }

      syncUiFromSim(true);
    },
    [pushMentor, syncUiFromSim],
  );

  const handlePromoteTowerSlot = useCallback(
    (slotId: string) => {
      const tower = simRef.current.placedTowers.find(
        (t) => t.slotId === slotId,
      );
      if (tower) {
        handlePromoteUnit(tower.unitInstanceId);
      }
    },
    [handlePromoteUnit],
  );

  const handleRemoveTower = useCallback(
    (slotId: string) => {
      const s = simRef.current;
      const tower = s.placedTowers.find((t) => t.slotId === slotId);
      if (!tower) return;
      const def = getCharacterDef(tower.characterId);
      s.gold += Math.round(def.cost * 0.7);
      s.placedTowers = s.placedTowers.filter((t) => t.slotId !== slotId);
      soundEngine.playRecall();
      setSelectedSlotId(null);
      syncUiFromSim(true);
    },
    [syncUiFromSim],
  );

  const handleCycleTargeting = useCallback(
    (slotId: string) => {
      const order: TargetingMode[] = ['first', 'strong', 'last', 'close'];
      const s = simRef.current;
      const tower = s.placedTowers.find((t) => t.slotId === slotId);
      if (!tower) return;
      const nextIdx = (order.indexOf(tower.targeting) + 1) % order.length;
      tower.targeting = order[nextIdx];
      soundEngine.playTap();
      syncUiFromSim(true);
    },
    [syncUiFromSim],
  );

  useEffect(() => {
    if (
      !autoWave ||
      waveActive ||
      status !== 'playing' ||
      waveIndex >= STAGES[stageId].waves.length ||
      (waveIndex === 0 && placedTowers.length === 0)
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      handleStartWave();
    }, 950);
    return () => window.clearTimeout(timer);
  }, [
    autoWave,
    waveActive,
    status,
    waveIndex,
    placedTowers.length,
    handleStartWave,
  ]);

  const handleToggleTeamMember = useCallback(
    (instanceId: string) => {
      const isPlaced = simRef.current.placedTowers.some(
        (t) => t.unitInstanceId === instanceId,
      );
      if (isPlaced) return;

      setTeamUnitIds((prev) => {
        if (prev.includes(instanceId)) {
          return prev.filter((id) => id !== instanceId);
        }
        if (prev.length >= MAX_TEAM_SLOTS) return prev;
        return [...prev, instanceId];
      });
      soundEngine.playTap();
    },
    [],
  );

  const handleStepSimulation = useCallback(
    (dt: number) => {
      if (status !== 'playing') return;
      const s = simRef.current;

      // 1. Spawn queued enemies
      if (s.waveActive && s.spawnQueue.length > 0) {
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const next = s.spawnQueue.shift()!;
          const enemy = createEnemyForWave(
            next.kind,
            s.waveIndex + 1,
            `en-${s.nextUid++}`,
            s.stageId,
          );
          s.enemies.push(enemy);
          if (enemy.kind === 'boss') {
            soundEngine.playBossAlert();
          }
          s.spawnTimer = s.spawnQueue[0]?.delay ?? 0.8;
        }
      }

      const activeSynergies = computeActiveSynergies(s.placedTowers);

      // Helper to award XP to all placed towers on kill
      const rewardKill = (enemy: EnemyInstance) => {
        s.gold += enemy.rewardGold;
        const xpEach = Math.max(8, Math.round(enemy.rewardXp / Math.max(1, s.placedTowers.length)));
        for (const tower of s.placedTowers) {
          const uIdx = s.ownedUnits.findIndex(
            (u) => u.instanceId === tower.unitInstanceId,
          );
          if (uIdx >= 0) {
            const { updated, evolved } = applyUnitXp(s.ownedUnits[uIdx], xpEach);
            s.ownedUnits[uIdx] = updated;
            if (evolved) {
              tower.animState = 'Evolve_Up';
              tower.animNonce += 1;
              tower.evolveAnimTimer = 1.05;
              soundEngine.playEvolve();
              s.particles.push({
                id: `pt-evo-${s.nextUid++}`,
                x: tower.x,
                y: tower.y + 0.5,
                z: tower.z,
                color: '#facc15',
                age: 0,
                duration: 0.8,
                scale: 1.5,
                kind: 'evolve',
              });
              if (!mentorTriggeredRef.current.firstSynergyOrEvolve) {
                mentorTriggeredRef.current.firstSynergyOrEvolve = true;
                const def = getCharacterDef(updated.characterId);
                pushMentor({
                  title: `${def.name} chegou a ${updated.starLevel}★!`,
                  text: `${def.name} ganhou experiência em batalha e evoluiu em campo!`,
                  expression: 'excited',
                });
              }
            }
          }
        }
      };

      // 2. Update Towers (Attack_Basic, Attack_Special, Evolve_Up timer)
      for (const tower of s.placedTowers) {
        if (tower.evolveAnimTimer > 0) {
          tower.evolveAnimTimer = Math.max(0, tower.evolveAnimTimer - dt);
          if (tower.evolveAnimTimer === 0 && tower.animState === 'Evolve_Up') {
            tower.animState = 'Idle';
          }
        }

        const unit = s.ownedUnits.find(
          (u) => u.instanceId === tower.unitInstanceId,
        );
        if (!unit) continue;

        const def = getCharacterDef(tower.characterId);
        const auraBonus = computeSupportAuraForSlot(
          tower.slotId,
          s.placedTowers,
          s.ownedUnits,
        );
        const stats = computeEffectiveUnitStats(
          def,
          unit.starLevel,
          activeSynergies,
          auraBonus,
        );

        tower.cooldown = Math.max(0, tower.cooldown - dt);

        // BTD6 targeting priority selection within range
        const bestTarget = selectTargetEnemy(
          s.enemies,
          tower.x,
          tower.z,
          stats.range,
          tower.targeting,
        );

        if (bestTarget && tower.cooldown <= 0) {
          tower.facingYaw = Math.atan2(
            bestTarget.x - tower.x,
            bestTarget.z - tower.z,
          );
          const isSpecial = tower.energy >= def.maxEnergy;
          const soundElement = def.elementLabel ?? def.faction;
          if (isSpecial) {
            tower.energy = 0;
            soundEngine.playSpecial(soundElement, def.id);
          } else {
            tower.energy = Math.min(
              def.maxEnergy,
              tower.energy + stats.energyGainPerHit,
            );
            soundEngine.playShot(soundElement, def.id);
          }

          tower.cooldown = 1 / stats.attackSpeed;
          if (tower.evolveAnimTimer <= 0) {
            tower.animState = isSpecial ? 'Attack_Special' : 'Attack_Basic';
            tower.animNonce += 1;
          }

          const sp = spawnPointsRef.current[tower.slotId] ?? [
            tower.x,
            tower.y + 0.55,
            tower.z,
          ];

          s.projectiles.push({
            id: `prj-${s.nextUid++}`,
            fromX: sp[0],
            fromY: sp[1],
            fromZ: sp[2],
            x: sp[0],
            y: sp[1],
            z: sp[2],
            targetEnemyId: bestTarget.id,
            speed: isSpecial ? 9.5 : 8.2,
            damage: stats.damage,
            color: isSpecial ? '#facc15' : def.projectileColor,
            isSpecial,
            splashRadius: isSpecial
              ? def.splashRadius ?? 1.25
              : def.splashRadius
                ? def.splashRadius * 0.55
                : 0,
            appliesSlow: isSpecial
              ? def.appliesSlow ?? 0.15
              : (def.appliesSlow ?? 0) * 0.45,
            appliesPoisonDps: isSpecial
              ? def.appliesPoisonDps ?? 0
              : (def.appliesPoisonDps ?? 0) * 0.4,
            sourceUnitInstanceId: unit.instanceId,
            kind:
              def.id === 'bulbasaur'
                ? isSpecial
                  ? 'vine'
                  : 'seed'
                : 'bolt',
          });
        } else if (!bestTarget && tower.evolveAnimTimer <= 0 && tower.cooldown <= 0.1) {
          if (tower.animState !== 'Idle') {
            tower.animState = 'Idle';
          }
        }
      }

      // 3. Update Projectiles & Apply Damage / Status Effects
      const survivingProjectiles: ProjectileInstance[] = [];
      for (const proj of s.projectiles) {
        const target = s.enemies.find((e) => e.id === proj.targetEnemyId);
        if (!target || target.fainting) continue;

        const tx = target.x;
        const ty = target.y + 0.52;
        const tz = target.z;
        const dx = tx - proj.x;
        const dy = ty - proj.y;
        const dz = tz - proj.z;
        const dist = Math.hypot(dx, dy, dz);
        const step = proj.speed * dt;

        if (dist <= step + 0.15) {
          const sourceTower = s.placedTowers.find(
            (t) => t.unitInstanceId === proj.sourceUnitInstanceId,
          );
          const sourceDef = getCharacterDef(
            sourceTower?.characterId ?? 'bulbasaur',
          );

          const applyHitTo = (en: EnemyInstance, dmgScale = 1) => {
            if (en.fainting) return;
            const dmg = Math.round(
              computeDamageAgainstEnemy(
                proj.damage,
                sourceDef,
                en,
                proj.isSpecial,
              ) * dmgScale,
            );
            en.hp = Math.max(0, en.hp - dmg);
            en.hitFlashTimer = 0.09;

            if (proj.appliesSlow > 0) {
              en.slowTimer = Math.max(en.slowTimer, proj.isSpecial ? 2.8 : 1.6);
              en.slowFactor = Math.max(en.slowFactor, proj.appliesSlow);
            }
            if (proj.appliesPoisonDps > 0) {
              en.poisonTimer = Math.max(en.poisonTimer, proj.isSpecial ? 3.5 : 2.2);
              en.poisonDps = Math.max(en.poisonDps, proj.appliesPoisonDps);
            }

            // Mentor trigger: first time enemy drops < 25% HP
            if (
              en.hp > 0 &&
              en.hp / en.maxHp <= 0.25 &&
              en.kind !== 'boss' &&
              s.captureCharges > 0 &&
              !mentorTriggeredRef.current.lowHpCapture
            ) {
              mentorTriggeredRef.current.lowHpCapture = true;
              pushMentor({
                title: 'Hora da captura!',
                text: `${en.name} está quase sem forças! Toque em "Capturar!" sobre ele para levá-lo à sua equipe.`,
                expression: 'alert',
              });
            }

            if (en.hp <= 0 && !en.fainting) {
              en.fainting = true;
              en.faintTimer = 0.55;
              soundEngine.playFaint();
              rewardKill(en);
              s.particles.push({
                id: `pt-faint-${s.nextUid++}`,
                x: en.x,
                y: en.y + 0.4,
                z: en.z,
                color: en.primaryColor,
                age: 0,
                duration: 0.55,
                scale: 1.25,
                kind: 'faint',
              });
            }
          };

          applyHitTo(target, 1);

          if (proj.splashRadius > 0) {
            for (const other of s.enemies) {
              if (other.id === target.id || other.fainting) continue;
              const sDist = Math.hypot(other.x - target.x, other.z - target.z);
              if (sDist <= proj.splashRadius) {
                applyHitTo(other, 0.72);
              }
            }
          }

          const effectiveness = getAttackEffectiveness(sourceDef, target);
          soundEngine.playHit(effectiveness);
          s.particles.push({
            id: `pt-hit-${s.nextUid++}`,
            x: tx,
            y: ty,
            z: tz,
            color: proj.color,
            age: 0,
            duration: proj.isSpecial ? 0.5 : 0.32,
            scale: proj.isSpecial ? 1.45 : 0.8,
            kind: proj.kind === 'vine' ? 'vine' : 'hit',
          });
        } else {
          proj.x += (dx / dist) * step;
          proj.y += (dy / dist) * step;
          proj.z += (dz / dist) * step;
          survivingProjectiles.push(proj);
        }
      }
      s.projectiles = survivingProjectiles;

      // 4. Update Enemies along Path + Poison/Slow + Faint removal
      const survivingEnemies: EnemyInstance[] = [];
      for (const enemy of s.enemies) {
        if (enemy.hitFlashTimer > 0) {
          enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
        }

        if (enemy.fainting) {
          enemy.faintTimer -= dt;
          if (enemy.faintTimer > 0) {
            survivingEnemies.push(enemy);
          }
          continue;
        }

        if (enemy.slowTimer > 0) {
          enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
          if (enemy.slowTimer === 0) enemy.slowFactor = 0;
        }

        if (enemy.poisonTimer > 0) {
          enemy.poisonTimer = Math.max(0, enemy.poisonTimer - dt);
          enemy.hp = Math.max(0, enemy.hp - enemy.poisonDps * dt);
          if (enemy.hp <= 0) {
            enemy.fainting = true;
            enemy.faintTimer = 0.55;
            soundEngine.playFaint();
            rewardKill(enemy);
            survivingEnemies.push(enemy);
            continue;
          }
        }

        const effectiveSpeed = enemy.speed * (1 - enemy.slowFactor);
        enemy.pathProgress += effectiveSpeed * dt;

        if (enemy.pathProgress >= 1) {
          const dmgLives = enemy.kind === 'boss' ? 4 : 1;
          s.lives = Math.max(0, s.lives - dmgLives);
          soundEngine.playDamageBase();
          if (s.lives <= 0) {
            setStatus('gameover');
          }
          continue;
        }

        const pos = samplePathPosition(enemy.pathProgress, s.stageId);
        enemy.x = pos.x;
        enemy.y = pos.y;
        enemy.z = pos.z;
        enemy.yaw = pos.yaw;
        survivingEnemies.push(enemy);
      }
      s.enemies = survivingEnemies;

      // 5. Update Particles
      s.particles = s.particles
        .map((p) => ({ ...p, age: p.age + dt }))
        .filter((p) => p.age < p.duration);

      // 6. Check Wave Completion / Victory
      if (
        s.waveActive &&
        s.spawnQueue.length === 0 &&
        s.enemies.length === 0 &&
        s.lives > 0
      ) {
        s.waveActive = false;
        s.gold += 35 + s.waveIndex * 10;
        const stageWaves = STAGES[s.stageId].waves;
        if (s.waveIndex + 1 >= stageWaves.length) {
          soundEngine.playVictory();
          setStatus('victory');
          const currentIdx = STAGE_ORDER.indexOf(s.stageId);
          const nextIdx = currentIdx + 1;
          if (nextIdx < STAGE_ORDER.length) {
            setMaxUnlockedIndex((prev) => {
              const nextMax = Math.max(prev, nextIdx);
              localStorage.setItem('bastion_max_unlocked_index', String(nextMax));
              return nextMax;
            });
          }
        } else {
          s.waveIndex += 1;
        }
        syncUiFromSim(true);
        return;
      }

      syncUiFromSim(false);
    },
    [status, pushMentor, syncUiFromSim],
  );

  const handleUpdateSpawnPoint = useCallback(
    (slotId: string, worldPos: [number, number, number]) => {
      spawnPointsRef.current[slotId] = worldPos;
    },
    [],
  );

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleAssignGlb = useCallback((asset: GlbCustomAsset) => {
    setCustomGlbs((prev) => ({
      ...prev,
      [asset.characterId]: asset,
    }));
    setSavedSkinIds((prev) => prev.filter((id) => id !== asset.characterId));
  }, []);

  const handleSaveSkin = useCallback(
    async (characterId: string) => {
      const asset = customGlbs[characterId];
      if (!asset) return;
      const ok = await saveGlbSkin(asset);
      if (ok) {
        soundEngine.playEvolve();
        setSavedSkinIds((prev) =>
          prev.includes(characterId) ? prev : [...prev, characterId],
        );
      }
    },
    [customGlbs],
  );

  const handleSaveAllSkins = useCallback(async () => {
    const assets = Object.values(customGlbs);
    if (assets.length === 0) return;
    const ok = await saveAllGlbSkins(assets);
    if (ok) {
      soundEngine.playEvolve();
      setSavedSkinIds(assets.map((a) => a.characterId));
    }
  }, [customGlbs]);

  const handleResetGlb = useCallback((characterId: string) => {
    setCustomGlbs((prev) => {
      const copy = { ...prev };
      delete copy[characterId];
      return copy;
    });
    setSavedSkinIds((prev) => prev.filter((id) => id !== characterId));
    void deleteGlbSkin(characterId);
  }, []);

  const handleSendToTeamFromStudio = useCallback(
    (characterId: string): { ok: boolean; message: string } => {
      const s = simRef.current;
      const def = getCharacterDef(characterId);
      let unit = s.ownedUnits.find((u) => u.characterId === characterId);

      if (!unit) {
        const newUnit: OwnedUnit = {
          instanceId: `unit-dex-${s.nextUid++}`,
          characterId: def.id,
          starLevel: 1,
          xp: 0,
          xpToNext: 100,
        };
        s.ownedUnits = [...s.ownedUnits, newUnit];
        setOwnedUnits([...s.ownedUnits]);
        unit = newUnit;
      }

      if (teamUnitIds.includes(unit.instanceId)) {
        soundEngine.playTap();
        setSelectedTeamUnitId(unit.instanceId);
        return {
          ok: true,
          message: `${def.name} já está escalado no time ativo e pronto para posicionar.`,
        };
      }

      if (teamUnitIds.length < MAX_TEAM_SLOTS) {
        soundEngine.playPlace();
        setTeamUnitIds((prev) => [...prev, unit.instanceId]);
        setSelectedTeamUnitId(unit.instanceId);
        return {
          ok: true,
          message: `${def.name} entrou no time ativo! Volte para Jogar para posicioná-lo.`,
        };
      }

      // Swap with the last unplaced team slot so player can immediately test any Pokémon
      const unplacedIdx = [...teamUnitIds]
        .reverse()
        .findIndex(
          (id) => !s.placedTowers.some((t) => t.unitInstanceId === id),
        );

      if (unplacedIdx < 0) {
        soundEngine.playError();
        return {
          ok: false,
          message:
            'Todos os 6 Pokémon do time já estão no campo. Recolha um deles para trocar.',
        };
      }

      const replaceIndex = teamUnitIds.length - 1 - unplacedIdx;
      const replacedUnit = s.ownedUnits.find(
        (u) => u.instanceId === teamUnitIds[replaceIndex],
      );
      const replacedName = replacedUnit
        ? getCharacterDef(replacedUnit.characterId).name
        : 'aliado';

      soundEngine.playPlace();
      setTeamUnitIds((prev) =>
        prev.map((id, idx) => (idx === replaceIndex ? unit!.instanceId : id)),
      );
      setSelectedTeamUnitId(unit.instanceId);
      return {
        ok: true,
        message: `${def.name} assumiu a vaga de ${replacedName} no time ativo!`,
      };
    },
    [teamUnitIds],
  );

  const bgClass =
    stageId === 'firered-room'
      ? 'bg-[#1d2944]'
      : stageId === 'firered-lorelei'
        ? 'bg-[#10243d]'
        : stageId === 'firered-pokecenter'
          ? 'bg-[#2b1e2e]'
          : 'bg-[#4ba3e3]';

  return (
    <div className={`relative w-full h-full overflow-hidden ${bgClass}`}>
      {/* Persistent 3D Board Viewport */}
      <TacticalBoardScene
        stageId={stageId}
        isSoftwareGl={isSoftwareGl}
        isTitleMode={status === 'title'}
        isPaused={status === 'paused' || activeTab !== 'play'}
        speedMultiplier={speedMultiplier}
        lives={lives}
        maxLives={INITIAL_LIVES}
        captureCharges={captureCharges}
        recruitMode={recruitMode}
        selectedSlotId={selectedSlotId}
        selectedTeamUnitId={selectedTeamUnitId}
        placedTowers={placedTowers}
        ownedUnits={ownedUnits}
        synergies={synergies}
        enemies={enemies}
        projectiles={projectiles}
        particles={particles}
        customGlbs={customGlbs}
        cameraPresetNonce={cameraPresetNonce}
        onSelectTower={handleSelectTower}
        onPlaceTowerAt={handlePlaceTowerAt}
        onClearSelection={() => setSelectedSlotId(null)}
        onCaptureEnemy={handleCaptureEnemy}
        onStepSimulation={handleStepSimulation}
        onUpdateSpawnPoint={handleUpdateSpawnPoint}
      />

      {/* Title Screen Overlay */}
      {status === 'title' && activeTab === 'play' && (
        <TitleScreen
          stageId={stageId}
          onSelectStage={handleSelectStage}
          onOpenRouteMap={() => setShowRouteMapModal(true)}
          onStart={handleStartGame}
          onOpenStudio={() => {
            setStatus('playing');
            setActiveTab('studio');
          }}
        />
      )}

      {/* Active Screen Views */}
      {status !== 'title' && activeTab === 'play' && (
        <GameHud
          stageId={stageId}
          waveIndex={waveIndex}
          waveActive={waveActive}
          autoWave={autoWave}
          gold={gold}
          lives={lives}
          captureCharges={captureCharges}
          capturableEnemyCount={capturableEnemyCount}
          recruitMode={recruitMode}
          speedMultiplier={speedMultiplier}
          muted={muted}
          mentorEnabled={mentorEnabled}
          mentorMessage={mentorMessage}
          teamUnitIds={teamUnitIds}
          ownedUnits={ownedUnits}
          placedTowers={placedTowers}
          synergies={synergies}
          selectedTeamUnitId={selectedTeamUnitId}
          selectedSlotId={selectedSlotId}
          onOpenRouteMap={() => setShowRouteMapModal(true)}
          onSelectStage={handleSelectStage}
          onToggleSpeed={() =>
            setSpeedMultiplier((s) => (s === 1 ? 2 : 1))
          }
          onToggleAutoWave={() => {
            soundEngine.playTap();
            setAutoWave((a) => !a);
          }}
          onToggleMute={handleToggleMute}
          onToggleMentor={() => setMentorEnabled((m) => !m)}
          onDismissMentor={handleDismissMentor}
          onPause={() => setStatus('paused')}
          onResetCamera={() => setCameraPresetNonce((n) => n + 1)}
          onStartWave={handleStartWave}
          onToggleRecruitMode={() => setRecruitMode((r) => !r)}
          onSelectTeamUnit={(id) => {
            soundEngine.playTap();
            setSelectedTeamUnitId((prev) => (prev === id ? null : id));
          }}
          onPromoteTower={handlePromoteTowerSlot}
          onCycleTargeting={handleCycleTargeting}
          onRemoveTower={handleRemoveTower}
          onClearSlotSelection={() => setSelectedSlotId(null)}
        />
      )}

      {status !== 'title' && activeTab === 'roster' && (
        <RosterView
          gold={gold}
          ownedUnits={ownedUnits}
          teamUnitIds={teamUnitIds}
          placedTowers={placedTowers}
          customGlbs={customGlbs}
          onToggleTeamMember={handleToggleTeamMember}
          onPromoteUnit={handlePromoteUnit}
          onOpenUnitInStudio={(charId) => {
            setStudioCharacterId(charId);
            setActiveTab('studio');
          }}
        />
      )}

      {status !== 'title' && activeTab === 'studio' && (
        <GlbStudioView
          isSoftwareGl={isSoftwareGl}
          selectedCharacterId={studioCharacterId}
          selectedStageId={studioStageId}
          customGlbs={customGlbs}
          savedSkinIds={savedSkinIds}
          teamUnitIds={teamUnitIds}
          ownedUnits={ownedUnits}
          onSelectCharacter={setStudioCharacterId}
          onSelectStageId={setStudioStageId}
          onAssignGlb={handleAssignGlb}
          onSaveSkin={handleSaveSkin}
          onSaveAllSkins={handleSaveAllSkins}
          onResetGlb={handleResetGlb}
          onSendToTeam={handleSendToTeamFromStudio}
          onGoToPlay={() => {
            soundEngine.playTap();
            setActiveTab('play');
          }}
        />
      )}

      {/* Bottom App Navigation Bar (1-Hand Portrait Ergonomics) */}
      {status !== 'title' && (
        <nav
          aria-label="Navegação principal"
          className="fixed inset-x-0 bottom-0 z-30 h-16 glass-panel border-t border-white/15 px-4 flex items-center justify-around max-w-full"
        >
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              setActiveTab('play');
            }}
            className={`min-h-[46px] px-4 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'play'
                ? 'text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Gamepad2 className="w-5 h-5" />
            <span>Jogar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              setActiveTab('roster');
            }}
            className={`min-h-[46px] px-4 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'roster'
                ? 'text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-5 h-5" />
            <span>Elenco</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              setActiveTab('studio');
            }}
            className={`min-h-[46px] px-4 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'studio'
                ? 'text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Box className="w-5 h-5" />
            <span>Estúdio .GLB</span>
          </button>
        </nav>
      )}

      {/* Pause / Victory / Defeat Modal */}
      <GameModals
        status={status}
        waveReached={waveIndex + 1}
        totalWaves={STAGES[stageId]?.waves?.length ?? WAVES.length}
        gold={gold}
        lives={lives}
        capturedCount={capturedCount}
        hasNextMap={STAGE_ORDER.indexOf(stageId) + 1 < STAGE_ORDER.length}
        onResume={() => setStatus('playing')}
        onRestart={() => handleRestartGame(stageId)}
        onNextMap={handleAdvanceToNextStage}
      />

      {/* Route Map Modal (15 Connected Stages Across 3 Acts) */}
      <RouteMapModal
        isOpen={showRouteMapModal}
        currentStageId={stageId}
        maxUnlockedIndex={maxUnlockedIndex}
        onSelectStage={(id) => {
          handleSelectStage(id);
          setShowRouteMapModal(false);
        }}
        onClose={() => setShowRouteMapModal(false)}
      />
    </div>
  );
}
