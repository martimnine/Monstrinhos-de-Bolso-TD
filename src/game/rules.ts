import {
  CAPTURE_HP_THRESHOLD,
  CHARACTER_ROSTER,
  FACTION_META,
  STAGES,
  TOWER_MIN_SPACING,
} from './constants';
import type {
  ActiveSynergy,
  CharacterDef,
  EnemyInstance,
  EnemyKind,
  FactionGroup,
  OwnedUnit,
  PlacedTower,
  StageId,
  TargetingMode,
} from '../types/game';

export function getCharacterDef(characterId: string): CharacterDef {
  return (
    CHARACTER_ROSTER.find((c) => c.id === characterId) ?? CHARACTER_ROSTER[0]
  );
}

export function getXpThresholdForStar(starLevel: 1 | 2 | 3): number {
  if (starLevel === 1) return 100;
  if (starLevel === 2) return 240;
  return 9999;
}

export function applyUnitXp(
  unit: OwnedUnit,
  xpGain: number,
): { updated: OwnedUnit; evolved: boolean } {
  if (unit.starLevel >= 3) {
    return { updated: unit, evolved: false };
  }

  let nextXp = unit.xp + xpGain;
  let nextStar: 1 | 2 | 3 = unit.starLevel;
  let evolved = false;
  let threshold = getXpThresholdForStar(nextStar);

  while (nextStar < 3 && nextXp >= threshold) {
    nextXp -= threshold;
    nextStar = (nextStar + 1) as 1 | 2 | 3;
    evolved = true;
    threshold = getXpThresholdForStar(nextStar);
  }

  if (nextStar === 3) {
    nextXp = 0;
  }

  return {
    updated: {
      ...unit,
      starLevel: nextStar,
      xp: nextXp,
      xpToNext: threshold,
    },
    evolved,
  };
}

export function computeActiveSynergies(
  placedTowers: PlacedTower[],
): ActiveSynergy[] {
  const uniqueCharsByFaction = new Map<FactionGroup, Set<string>>();

  for (const tower of placedTowers) {
    const def = getCharacterDef(tower.characterId);
    const set = uniqueCharsByFaction.get(def.faction) ?? new Set<string>();
    set.add(def.id);
    uniqueCharsByFaction.set(def.faction, set);
  }

  const factions: FactionGroup[] = [
    'Combate',
    'Místico',
    'Fera',
    'Aço',
  ];

  return factions
    .map((faction): ActiveSynergy => {
      const count = uniqueCharsByFaction.get(faction)?.size ?? 0;
      const tier: 0 | 2 | 3 = count >= 3 ? 3 : count >= 2 ? 2 : 0;

      let damageMult = 1;
      let attackSpeedMult = 1;
      let rangeBonus = 0;
      let energyGainBonus = 0;

      if (faction === 'Combate') {
        if (tier === 2) damageMult = 1.18;
        if (tier === 3) {
          damageMult = 1.35;
          attackSpeedMult = 1.15;
        }
      } else if (faction === 'Místico') {
        if (tier === 2) energyGainBonus = 0.25;
        if (tier === 3) {
          energyGainBonus = 0.5;
          damageMult = 1.18;
        }
      } else if (faction === 'Fera') {
        if (tier === 2) {
          attackSpeedMult = 1.15;
          rangeBonus = 0.22;
        }
        if (tier === 3) {
          attackSpeedMult = 1.3;
          rangeBonus = 0.45;
        }
      } else if (faction === 'Aço') {
        if (tier === 2) {
          rangeBonus = 0.3;
          damageMult = 1.12;
        }
        if (tier === 3) {
          rangeBonus = 0.6;
          damageMult = 1.28;
        }
      }

      const meta = FACTION_META[faction];
      const bonusLabel =
        tier === 3
          ? meta.tier3Desc
          : tier === 2
            ? meta.tier2Desc
            : `${count}/2 para ativar`;

      return {
        faction,
        count,
        tier,
        bonusLabel,
        damageMult,
        attackSpeedMult,
        rangeBonus,
        energyGainBonus,
      };
    })
    .sort((a, b) => b.tier - a.tier || b.count - a.count);
}

export function computeEffectiveUnitStats(
  def: CharacterDef,
  starLevel: 1 | 2 | 3,
  synergies: ActiveSynergy[],
  auraBonus = 0,
): {
  damage: number;
  attackSpeed: number;
  range: number;
  energyGainPerHit: number;
} {
  const starMult = starLevel === 1 ? 1 : starLevel === 2 ? 1.55 : 2.35;
  const speedStarMult = starLevel === 1 ? 1 : starLevel === 2 ? 1.12 : 1.28;

  const factionSyn = synergies.find((s) => s.faction === def.faction);
  const damageMult = (factionSyn?.damageMult ?? 1) + auraBonus;
  const speedMult = (factionSyn?.attackSpeedMult ?? 1) + auraBonus * 0.6;
  const rangeBonus = factionSyn?.rangeBonus ?? 0;
  const energyBonus = factionSyn?.energyGainBonus ?? 0;

  const classRangeStep =
    def.rangePerStar ??
    (def.unitClass === 'Atirador'
      ? 0.16
      : def.unitClass === 'Suporte de Campo'
        ? 0.13
        : def.unitClass === 'Ataque em Área'
          ? 0.1
          : 0.08);
  const starRangeBonus = (starLevel - 1) * classRangeStep;

  return {
    damage: Math.round(def.baseDamage * starMult * damageMult),
    attackSpeed: Number((def.attackSpeed * speedStarMult * speedMult).toFixed(2)),
    range: Number((def.range + starRangeBonus + rangeBonus).toFixed(2)),
    energyGainPerHit: 1 + energyBonus,
  };
}

export function distanceToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 1e-6) {
    return Math.hypot(px - ax, pz - az);
  }
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const projX = ax + vx * t;
  const projZ = az + vz * t;
  return Math.hypot(px - projX, pz - projZ);
}

export function isValidTowerPlacement(
  x: number,
  z: number,
  placedTowers: Pick<PlacedTower, 'slotId' | 'x' | 'z'>[],
  stageId: StageId = 'firered-room',
  ignoreSlotId?: string,
): { valid: boolean; reason?: 'bounds' | 'path' | 'obstacle' | 'tower' } {
  const stage = STAGES[stageId];
  if (
    x < stage.bounds.minX ||
    x > stage.bounds.maxX ||
    z < stage.bounds.minZ ||
    z > stage.bounds.maxZ
  ) {
    return { valid: false, reason: 'bounds' };
  }

  for (let i = 0; i < stage.waypoints.length - 1; i++) {
    const a = stage.waypoints[i];
    const b = stage.waypoints[i + 1];
    const dist = distanceToSegment2D(x, z, a[0], a[2], b[0], b[2]);
    if (dist < stage.pathClearance) {
      return { valid: false, reason: 'path' };
    }
  }

  for (const obs of stage.obstacles) {
    if (obs.halfW !== undefined && obs.halfD !== undefined) {
      const margin = 0.32;
      if (
        Math.abs(x - obs.x) < obs.halfW + margin &&
        Math.abs(z - obs.z) < obs.halfD + margin
      ) {
        return { valid: false, reason: 'obstacle' };
      }
    } else {
      const dist = Math.hypot(x - obs.x, z - obs.z);
      if (dist < obs.radius + 0.28) {
        return { valid: false, reason: 'obstacle' };
      }
    }
  }

  for (const tower of placedTowers) {
    if (ignoreSlotId && tower.slotId === ignoreSlotId) continue;
    const dist = Math.hypot(x - tower.x, z - tower.z);
    if (dist < TOWER_MIN_SPACING) {
      return { valid: false, reason: 'tower' };
    }
  }

  return { valid: true };
}

export function computeSupportAuraForSlot(
  slotId: string,
  placedTowers: PlacedTower[],
  ownedUnits: OwnedUnit[],
): number {
  const targetTower = placedTowers.find((t) => t.slotId === slotId);
  if (!targetTower) return 0;

  let maxBuff = 0;
  for (const tower of placedTowers) {
    if (tower.slotId === slotId) continue;
    const def = getCharacterDef(tower.characterId);
    if (!def.supportAuraBuff) continue;
    const unit = ownedUnits.find((u) => u.instanceId === tower.unitInstanceId);
    const supportRange = computeEffectiveUnitStats(
      def,
      unit?.starLevel ?? 1,
      [],
    ).range;
    const dist = Math.hypot(tower.x - targetTower.x, tower.z - targetTower.z);
    if (dist <= supportRange) {
      const starBonus =
        unit?.starLevel === 3 ? 0.1 : unit?.starLevel === 2 ? 0.05 : 0;
      maxBuff = Math.max(maxBuff, def.supportAuraBuff + starBonus);
    }
  }
  return maxBuff;
}

export function isEnemyInRange(
  towerX: number,
  towerZ: number,
  enemyX: number,
  enemyZ: number,
  range: number,
): boolean {
  const dx = enemyX - towerX;
  const dz = enemyZ - towerZ;
  return dx * dx + dz * dz <= range * range + 1e-6;
}

export function selectTargetEnemy(
  enemies: EnemyInstance[],
  slotX: number,
  slotZ: number,
  range: number,
  targeting: TargetingMode,
): EnemyInstance | null {
  let chosen: EnemyInstance | null = null;
  let bestScore = -Infinity;

  for (const enemy of enemies) {
    if (enemy.fainting || enemy.hp <= 0) continue;
    if (!isEnemyInRange(slotX, slotZ, enemy.x, enemy.z, range)) continue;
    const dist = Math.hypot(enemy.x - slotX, enemy.z - slotZ);

    let score = 0;
    if (targeting === 'first') {
      score = enemy.pathProgress;
    } else if (targeting === 'last') {
      score = -enemy.pathProgress;
    } else if (targeting === 'strong') {
      score = enemy.hp * 10 + enemy.pathProgress;
    } else {
      // close
      score = -dist;
    }

    if (score > bestScore) {
      bestScore = score;
      chosen = enemy;
    }
  }

  return chosen;
}

export function getAttackEffectiveness(
  def: CharacterDef,
  enemy: Pick<EnemyInstance, 'armor' | 'kind'>,
): 'super' | 'resist' | 'normal' {
  const isArmoredOrBoss = enemy.armor >= 0.25 || enemy.kind === 'boss';
  if (isArmoredOrBoss && def.armorShredBonus && def.armorShredBonus >= 0.4) {
    return 'super';
  }
  if (
    enemy.kind === 'wisp' &&
    (def.elementLabel === 'Místico' || def.elementLabel === 'Elétrico')
  ) {
    return 'super';
  }
  if (enemy.kind === 'scout' && def.elementLabel === 'Fogo') {
    return 'super';
  }
  if (isArmoredOrBoss && !def.armorShredBonus) {
    return 'resist';
  }
  return 'normal';
}

export function computeDamageAgainstEnemy(
  rawDamage: number,
  def: CharacterDef,
  enemy: Pick<EnemyInstance, 'armor' | 'kind'>,
  isSpecial: boolean,
): number {
  const specialMult = isSpecial ? 1.65 : 1.0;
  const tankBonus =
    def.armorShredBonus && (enemy.armor >= 0.15 || enemy.kind === 'boss')
      ? 1 + def.armorShredBonus
      : 1;
  const effectiveArmor = def.armorShredBonus
    ? enemy.armor * 0.35
    : enemy.armor;
  const mitigated = rawDamage * specialMult * tankBonus * (1 - effectiveArmor);
  return Math.max(2, Math.round(mitigated));
}

export function canCaptureEnemy(
  enemy: Pick<EnemyInstance, 'hp' | 'maxHp' | 'fainting' | 'kind' | 'captured'>,
  captureCharges: number,
): boolean {
  if (captureCharges <= 0) return false;
  if (enemy.fainting || enemy.captured) return false;
  if (enemy.kind === 'boss') return false;
  if (enemy.hp <= 0 || enemy.maxHp <= 0) return false;
  return enemy.hp / enemy.maxHp <= CAPTURE_HP_THRESHOLD;
}

export function samplePathPosition(
  progress: number,
  stageOrWaypoints: StageId | [number, number, number][] = 'firered-room',
): { x: number; y: number; z: number; yaw: number } {
  const waypoints = Array.isArray(stageOrWaypoints)
    ? stageOrWaypoints
    : STAGES[stageOrWaypoints].waypoints;
  const clamped = Math.max(0, Math.min(1, progress));
  if (waypoints.length === 0) return { x: 0, y: 0, z: 0, yaw: 0 };
  if (waypoints.length === 1) {
    return { x: waypoints[0][0], y: waypoints[0][1], z: waypoints[0][2], yaw: 0 };
  }

  const segLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    segLengths.push(len);
    totalLength += len;
  }

  let targetDist = clamped * totalLength;
  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (targetDist <= segLen || i === segLengths.length - 1) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      const t = segLen > 0 ? Math.min(1, targetDist / segLen) : 0;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      return { x, y, z, yaw };
    }
    targetDist -= segLen;
  }

  const last = waypoints[waypoints.length - 1];
  return { x: last[0], y: last[1], z: last[2], yaw: 0 };
}

export function createEnemyForWave(
  kind: EnemyKind,
  waveNumber: number,
  uid: string,
  stageId: StageId = 'firered-room',
): EnemyInstance {
  const waveScale = 1 + (waveNumber - 1) * 0.28;
  const start = samplePathPosition(0, stageId);

  if (kind === 'scout') {
    const hp = Math.round(72 * waveScale);
    return {
      id: uid,
      kind,
      name: 'Rattata',
      characterDefId: 'rattata-cap',
      archetype: 'enemy_scout',
      hp,
      maxHp: hp,
      speed: 0.088,
      armor: 0.04,
      rewardGold: 16,
      rewardXp: 24,
      pathProgress: 0,
      x: start.x,
      y: start.y,
      z: start.z,
      yaw: start.yaw,
      slowTimer: 0,
      slowFactor: 0,
      poisonTimer: 0,
      poisonDps: 0,
      fainting: false,
      faintTimer: 0,
      hitFlashTimer: 0,
      primaryColor: '#a855f7',
      accentColor: '#581c87',
      scale: 0.92,
    };
  }

  if (kind === 'wisp') {
    const hp = Math.round(92 * waveScale);
    return {
      id: uid,
      kind,
      name: 'Gastly',
      characterDefId: 'gastly-cap',
      archetype: 'enemy_wisp',
      hp,
      maxHp: hp,
      speed: 0.074,
      armor: 0.1,
      rewardGold: 20,
      rewardXp: 30,
      pathProgress: 0,
      x: start.x,
      y: start.y,
      z: start.z,
      yaw: start.yaw,
      slowTimer: 0,
      slowFactor: 0,
      poisonTimer: 0,
      poisonDps: 0,
      fainting: false,
      faintTimer: 0,
      hitFlashTimer: 0,
      primaryColor: '#6366f1',
      accentColor: '#312e81',
      scale: 0.96,
    };
  }

  if (kind === 'armored') {
    const hp = Math.round(175 * waveScale);
    return {
      id: uid,
      kind,
      name: 'Onix',
      characterDefId: 'onix-cap',
      archetype: 'enemy_armored',
      hp,
      maxHp: hp,
      speed: 0.048,
      armor: 0.36,
      rewardGold: 28,
      rewardXp: 42,
      pathProgress: 0,
      x: start.x,
      y: start.y,
      z: start.z,
      yaw: start.yaw,
      slowTimer: 0,
      slowFactor: 0,
      poisonTimer: 0,
      poisonDps: 0,
      fainting: false,
      faintTimer: 0,
      hitFlashTimer: 0,
      primaryColor: '#94a3b8',
      accentColor: '#475569',
      scale: 1.12,
    };
  }

  // Boss
  const hp = Math.round(520 * waveScale);
  return {
    id: uid,
    kind: 'boss',
    name: 'Tyranitar',
    characterDefId: 'onix-cap',
    archetype: 'enemy_boss',
    hp,
    maxHp: hp,
    speed: 0.036,
    armor: 0.42,
    rewardGold: 85,
    rewardXp: 110,
    pathProgress: 0,
    x: start.x,
    y: start.y,
    z: start.z,
    yaw: start.yaw,
    slowTimer: 0,
    slowFactor: 0,
    poisonTimer: 0,
    poisonDps: 0,
    fainting: false,
    faintTimer: 0,
    hitFlashTimer: 0,
    primaryColor: '#16a34a',
    accentColor: '#14532d',
    scale: 1.38,
  };
}
