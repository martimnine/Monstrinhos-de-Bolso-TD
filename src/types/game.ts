export type UnitClass =
  | 'Atirador'
  | 'Ataque em Área'
  | 'Suporte de Campo'
  | 'Caçador de Pesados';

export type FactionGroup =
  | 'Fera'
  | 'Místico'
  | 'Combate'
  | 'Aço';

export type TargetingMode = 'first' | 'strong' | 'last' | 'close';

export type ModelArchetype =
  | 'quadruped_flora'
  | 'flame_lizard'
  | 'water_turtle'
  | 'electric_mouse'
  | 'ranger_archer'
  | 'blade_samurai'
  | 'arcane_mage'
  | 'mech_turret'
  | 'wild_beast'
  | 'support_druid'
  | 'tank_hunter'
  | 'enemy_scout'
  | 'enemy_armored'
  | 'enemy_wisp'
  | 'enemy_boss';

export type AnimationClipName =
  | 'Idle'
  | 'Walk'
  | 'Run'
  | 'Attack_Basic'
  | 'Attack_Special'
  | 'Evolve_Up'
  | 'Faint';

export type UnitAnimState =
  | 'Idle'
  | 'Walk'
  | 'Attack_Basic'
  | 'Attack_Special'
  | 'Evolve_Up'
  | 'Faint';

export interface CharacterDef {
  id: string;
  dexNumber?: number;
  name: string;
  subtitle: string;
  elementLabel?: string;
  unitClass: UnitClass;
  faction: FactionGroup;
  archetype: ModelArchetype;
  cost: number;
  baseDamage: number;
  attackSpeed: number; // attacks per second
  range: number;
  rangePerStar?: number;
  maxEnergy: number;
  basicAttackName: string;
  specialAttackName: string;
  specialDescription: string;
  primaryColor: string;
  accentColor: string;
  projectileColor: string;
  isCapturableArchetype?: boolean;
  appliesSlow?: number; // 0..1 slow ratio
  appliesPoisonDps?: number;
  splashRadius?: number;
  armorShredBonus?: number; // bonus multiplier vs armored/high-HP
  supportAuraBuff?: number; // attack speed / dmg buff to nearby allies
}

export interface OwnedUnit {
  instanceId: string;
  characterId: string;
  starLevel: 1 | 2 | 3;
  xp: number;
  xpToNext: number;
  capturedFromWave?: number;
}

export interface BoardSlot {
  id: string;
  x: number;
  z: number;
  y: number;
}

export type ActNumber = 1 | 2 | 3;

export type BiomeType =
  | 'grassland'
  | 'forest'
  | 'stream'
  | 'rocky'
  | 'ice'
  | 'volcano'
  | 'electric'
  | 'swamp'
  | 'ruins'
  | 'shrine'
  | 'crystal'
  | 'sky'
  | 'victory'
  | 'champions'
  | 'pokecenter';

export type StageId =
  | 'map-1'
  | 'map-2'
  | 'map-3'
  | 'map-4'
  | 'map-5'
  | 'map-6'
  | 'map-7'
  | 'map-8'
  | 'map-9'
  | 'map-10'
  | 'map-11'
  | 'map-12'
  | 'map-13'
  | 'map-14'
  | 'map-15'
  | 'firered-room'
  | 'firered-lorelei'
  | 'firered-pokecenter'
  | 'bloons-meadow';

export interface MapObstacle {
  id: string;
  x: number;
  z: number;
  radius: number;
  halfW?: number;
  halfD?: number;
  kind: 'pond' | 'tree' | 'rock' | 'bush' | 'gate' | 'base' | 'furniture' | 'crystal' | 'pillar';
  scale?: number;
}

export interface StageDef {
  id: StageId;
  actNumber: ActNumber;
  mapIndex: number;
  name: string;
  shortName: string;
  subtitle: string;
  biome: BiomeType;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  pathClearance: number;
  waypoints: [number, number, number][];
  obstacles: MapObstacle[];
  waves: WaveDef[];
  defaultGlbUrl?: string;
}

export interface PlacedTower {
  slotId: string;
  x: number;
  y: number;
  z: number;
  unitInstanceId: string;
  characterId: string;
  cooldown: number;
  energy: number;
  animState: UnitAnimState;
  animNonce: number;
  facingYaw: number;
  evolveAnimTimer: number;
  targeting: TargetingMode;
}

export type EnemyKind = 'scout' | 'armored' | 'wisp' | 'boss';

export interface EnemyInstance {
  id: string;
  kind: EnemyKind;
  name: string;
  characterDefId: string;
  archetype: ModelArchetype;
  hp: number;
  maxHp: number;
  speed: number;
  armor: number;
  rewardGold: number;
  rewardXp: number;
  pathProgress: number; // 0..1 along trail
  x: number;
  y: number;
  z: number;
  yaw: number;
  slowTimer: number;
  slowFactor: number;
  poisonTimer: number;
  poisonDps: number;
  fainting: boolean;
  faintTimer: number;
  hitFlashTimer: number;
  captured?: boolean;
  primaryColor: string;
  accentColor: string;
  scale: number;
}

export interface ProjectileInstance {
  id: string;
  fromX: number;
  fromY: number;
  fromZ: number;
  x: number;
  y: number;
  z: number;
  targetEnemyId: string;
  speed: number;
  damage: number;
  color: string;
  isSpecial: boolean;
  splashRadius: number;
  appliesSlow: number;
  appliesPoisonDps: number;
  sourceUnitInstanceId: string;
  kind: 'seed' | 'vine' | 'bolt' | 'slash' | 'plasma' | 'aura';
}

export interface ParticleBurst {
  id: string;
  x: number;
  y: number;
  z: number;
  color: string;
  age: number;
  duration: number;
  scale: number;
  kind: 'hit' | 'vine' | 'evolve' | 'capture' | 'faint';
}

export interface ActiveSynergy {
  faction: FactionGroup;
  count: number;
  tier: 0 | 2 | 3;
  bonusLabel: string;
  damageMult: number;
  attackSpeedMult: number;
  rangeBonus: number;
  energyGainBonus: number;
}

export interface WaveEnemyGroup {
  kind: EnemyKind;
  count: number;
  interval: number;
}

export interface WaveDef {
  waveNumber: number;
  title: string;
  groups: WaveEnemyGroup[];
  recommendedClass: UnitClass;
  recommendedFaction: FactionGroup;
  threatNote: string;
  isBossWave?: boolean;
}

export type MentorExpression = 'neutral' | 'alert' | 'excited';

export interface MentorMessage {
  id: string;
  title: string;
  text: string;
  expression: MentorExpression;
}

export interface GlbCustomAsset {
  characterId: string;
  fileName: string;
  objectUrl: string;
  buffer: ArrayBuffer;
  detectedClips: {
    name: string;
    duration: number;
    mappedRole: AnimationClipName | null;
  }[];
  hasSpawnPoint: boolean;
  spawnPointLocal: [number, number, number];
  normalizedScale: number;
}

export type ScreenTab = 'play' | 'roster' | 'studio';
export type GameStatus = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';
