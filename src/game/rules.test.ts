import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTER_ROSTER } from './constants';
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
  isEnemyInRange,
  isValidTowerPlacement,
  samplePathPosition,
  selectTargetEnemy,
} from './rules';
import type { OwnedUnit, PlacedTower } from '../types/game';

function makeTower(
  slotId: string,
  characterId: string,
  x: number,
  z: number,
  unitInstanceId = 'u1',
): PlacedTower {
  return {
    slotId,
    x,
    y: 0.08,
    z,
    unitInstanceId,
    characterId,
    cooldown: 0,
    energy: 0,
    animState: 'Idle',
    animNonce: 0,
    facingYaw: 0,
    evolveAnimTimer: 0,
    targeting: 'first',
  };
}

test('synergy bonus activates at 2 and 3 distinct faction units', () => {
  const towersTwoWild: PlacedTower[] = [
    makeTower('tw-1', 'bulbasaur', -3.2, -3.1, 'u1'),
    makeTower('tw-2', 'squirtle', 0.2, -3.1, 'u2'),
  ];
  const syn = computeActiveSynergies(towersTwoWild);
  const wild = syn.find((s) => s.faction === 'Fera');
  assert.ok(wild);
  assert.equal(wild.count, 2);
  assert.equal(wild.tier, 2);
  assert.equal(wild.attackSpeedMult, 1.15);

  const towersThreeMech: PlacedTower[] = [
    makeTower('tw-1', 'magnezone', -3.2, -3.1, 'u1'),
    makeTower('tw-2', 'metagross', 0.2, -3.1, 'u2'),
    makeTower('tw-3', 'porygon-z', 1.4, -0.2, 'u3'),
  ];
  const syn3 = computeActiveSynergies(towersThreeMech);
  const mech = syn3.find((s) => s.faction === 'Aço');
  assert.ok(mech);
  assert.equal(mech.tier, 3);
  assert.equal(mech.rangeBonus, 0.6);
});

test('every Pokemon has a unique id, expanded roster >= 40, and strictly unique base range', () => {
  assert.ok(CHARACTER_ROSTER.length >= 40);
  const ids = new Set(CHARACTER_ROSTER.map((c) => c.id));
  assert.equal(ids.size, CHARACTER_ROSTER.length);

  const ranges = CHARACTER_ROSTER.map((c) => c.range);
  const uniqueRanges = new Set(ranges);
  assert.equal(uniqueRanges.size, CHARACTER_ROSTER.length);

  const bulba1 = computeEffectiveUnitStats(getCharacterDef('bulbasaur'), 1, []);
  const bulba3 = computeEffectiveUnitStats(getCharacterDef('bulbasaur'), 3, []);
  const scyther1 = computeEffectiveUnitStats(getCharacterDef('scyther'), 1, []);
  const pory1 = computeEffectiveUnitStats(getCharacterDef('porygon-z'), 1, []);
  assert.ok(bulba3.range > bulba1.range);
  assert.ok(pory1.range > scyther1.range);
});

test('Stage 1 FireRed Room checks adapted walkway path, open green rug, furniture AABBs, and bounds', () => {
  // Open spots on the central green rug & open floor are valid
  assert.deepEqual(isValidTowerPlacement(1.4, 0.8, [], 'firered-room'), {
    valid: true,
  });
  assert.deepEqual(isValidTowerPlacement(-1.4, 0.8, [], 'firered-room'), {
    valid: true,
  });

  // Adapted wooden corridor path from stairs mat
  const onRoomPath = isValidTowerPlacement(4.6, 0.5, [], 'firered-room');
  assert.equal(onRoomPath.valid, false);
  assert.equal(onRoomPath.reason, 'path');

  // Inside bed AABB
  const onBed = isValidTowerPlacement(-4.95, 1.5, [], 'firered-room');
  assert.equal(onBed.valid, false);
  assert.equal(onBed.reason, 'obstacle');

  // Outside room wall bounds
  const outRoomBounds = isValidTowerPlacement(0, 4.5, [], 'firered-room');
  assert.equal(outRoomBounds.valid, false);
  assert.equal(outRoomBounds.reason, 'bounds');
});

test('Stage 2 Lorelei Arena & Stage 3 Pokemon Center check paths, pillars/counters, and open areas', () => {
  // Lorelei central arena floor (away from Z=-0.4 crossing)
  assert.deepEqual(isValidTowerPlacement(0.8, 1.4, [], 'firered-lorelei'), {
    valid: true,
  });
  // Lorelei ice pillar
  const onIcePillar = isValidTowerPlacement(-3.6, 1.12, [], 'firered-lorelei');
  assert.equal(onIcePillar.valid, false);
  assert.equal(onIcePillar.reason, 'obstacle');

  // Pokemon Center open main lobby
  assert.deepEqual(isValidTowerPlacement(0.0, 1.9, [], 'firered-pokecenter'), {
    valid: true,
  });
  // Nurse Joy healing counter
  const onCounter = isValidTowerPlacement(0.0, -2.35, [], 'firered-pokecenter');
  assert.equal(onCounter.valid, false);
  assert.equal(onCounter.reason, 'obstacle');
});

test('Stage 2 Bloons Meadow placement checks path, pond, obstacles, bounds, and tower spacing', () => {
  // Open meadow grass near curve
  assert.deepEqual(isValidTowerPlacement(-3.0, -3.2, [], 'bloons-meadow'), {
    valid: true,
  });

  // Directly on sandy path
  const onPath = isValidTowerPlacement(0.0, -5.0, [], 'bloons-meadow');
  assert.equal(onPath.valid, false);
  assert.equal(onPath.reason, 'path');

  // Inside pond
  const inPond = isValidTowerPlacement(4.5, 1.8, [], 'bloons-meadow');
  assert.equal(inPond.valid, false);
  assert.equal(inPond.reason, 'obstacle');

  // Outside map bounds
  const outBounds = isValidTowerPlacement(6.5, 0, [], 'bloons-meadow');
  assert.equal(outBounds.valid, false);
  assert.equal(outBounds.reason, 'bounds');

  // Overlapping existing tower
  const placed = [makeTower('tw-1', 'bulbasaur', -3.0, -3.2)];
  const tooClose = isValidTowerPlacement(-2.5, -3.2, placed, 'bloons-meadow');
  assert.equal(tooClose.valid, false);
  assert.equal(tooClose.reason, 'tower');

  // Valid neighbor far enough away
  const validNeighbor = isValidTowerPlacement(
    -1.5,
    -3.2,
    placed,
    'bloons-meadow',
  );
  assert.equal(validNeighbor.valid, true);
});

test('support aura uses star-scaled effective range matching visual range circle', () => {
  const gardevoirDef = getCharacterDef('gardevoir');
  const rangeStar2 = computeEffectiveUnitStats(gardevoirDef, 2, []).range;
  const towers: PlacedTower[] = [
    makeTower('tw-1', 'bulbasaur', -(rangeStar2 - 0.1), 0, 'u1'),
    makeTower('tw-2', 'gardevoir', 0, 0, 'u2'),
    makeTower('tw-3', 'pikachu', rangeStar2 + 0.15, 0, 'u3'),
  ];
  const units: OwnedUnit[] = [
    { instanceId: 'u1', characterId: 'bulbasaur', starLevel: 1, xp: 0, xpToNext: 100 },
    { instanceId: 'u2', characterId: 'gardevoir', starLevel: 2, xp: 0, xpToNext: 240 },
    { instanceId: 'u3', characterId: 'pikachu', starLevel: 1, xp: 0, xpToNext: 100 },
  ];
  assert.ok(computeSupportAuraForSlot('tw-1', towers, units) > 0.22);
  assert.equal(computeSupportAuraForSlot('tw-3', towers, units), 0);
});

test('isEnemyInRange and effectiveness checks match combat geometry and types', () => {
  assert.equal(isEnemyInRange(0, 0, 2.5, 0, 2.5), true);
  assert.equal(isEnemyInRange(0, 0, 2.52, 0, 2.5), false);

  const armored = { armor: 0.36, kind: 'armored' as const };
  const wisp = { armor: 0.1, kind: 'wisp' as const };
  assert.equal(
    getAttackEffectiveness(getCharacterDef('magnezone'), armored),
    'super',
  );
  assert.equal(
    getAttackEffectiveness(getCharacterDef('pikachu'), armored),
    'resist',
  );
  assert.equal(
    getAttackEffectiveness(getCharacterDef('pikachu'), wisp),
    'super',
  );
});

test('BTD6 targeting priorities pick first, last, strong, and close correctly', () => {
  const e1 = createEnemyForWave('scout', 1, 'e1');
  e1.pathProgress = 0.2;
  e1.x = 0.5;
  e1.z = 0;
  e1.hp = 50;

  const e2 = createEnemyForWave('armored', 1, 'e2');
  e2.pathProgress = 0.5;
  e2.x = 2.0;
  e2.z = 0;
  e2.hp = 180;

  const e3 = createEnemyForWave('scout', 1, 'e3');
  e3.pathProgress = 0.8;
  e3.x = 1.5;
  e3.z = 0;
  e3.hp = 30;

  const list = [e1, e2, e3];
  assert.equal(selectTargetEnemy(list, 0, 0, 5, 'first')?.id, 'e3');
  assert.equal(selectTargetEnemy(list, 0, 0, 5, 'last')?.id, 'e1');
  assert.equal(selectTargetEnemy(list, 0, 0, 5, 'strong')?.id, 'e2');
  assert.equal(selectTargetEnemy(list, 0, 0, 5, 'close')?.id, 'e1');
});

test('XP promotes unit stars from 1★ to 2★ and 3★', () => {
  const unit: OwnedUnit = {
    instanceId: 'u1',
    characterId: 'bulbasaur',
    starLevel: 1,
    xp: 40,
    xpToNext: 100,
  };
  const first = applyUnitXp(unit, 70);
  assert.equal(first.evolved, true);
  assert.equal(first.updated.starLevel, 2);
  assert.equal(first.updated.xp, 10);

  const second = applyUnitXp(first.updated, 250);
  assert.equal(second.evolved, true);
  assert.equal(second.updated.starLevel, 3);
});

test('tank hunter deals bonus damage against armored enemies', () => {
  const tankHunter = getCharacterDef('magnezone');
  const archer = getCharacterDef('pikachu');
  const armored = { armor: 0.4, kind: 'armored' as const };

  const thDmg = computeDamageAgainstEnemy(30, tankHunter, armored, false);
  const arDmg = computeDamageAgainstEnemy(30, archer, armored, false);
  assert.ok(thDmg > arDmg);
});

test('capture eligibility requires <= 25% HP, non-boss, and available charges', () => {
  assert.equal(
    canCaptureEnemy(
      { hp: 20, maxHp: 100, fainting: false, kind: 'scout' },
      1,
    ),
    true,
  );
  assert.equal(
    canCaptureEnemy(
      { hp: 35, maxHp: 100, fainting: false, kind: 'scout' },
      1,
    ),
    false,
  );
  assert.equal(
    canCaptureEnemy(
      { hp: 20, maxHp: 100, fainting: false, kind: 'boss' },
      2,
    ),
    false,
  );
  assert.equal(
    canCaptureEnemy(
      { hp: 20, maxHp: 100, fainting: false, kind: 'scout' },
      0,
    ),
    false,
  );
});

test('effective stats scale with star level and path sampling stays bounded', () => {
  const def = getCharacterDef('bulbasaur');
  const stats1 = computeEffectiveUnitStats(def, 1, []);
  const stats3 = computeEffectiveUnitStats(def, 3, []);
  assert.ok(stats3.damage > stats1.damage * 2);

  const start = samplePathPosition(0);
  const end = samplePathPosition(1);
  assert.notEqual(start.x, end.x);
});
