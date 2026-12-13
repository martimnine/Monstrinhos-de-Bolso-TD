import * as THREE from 'three';
import type { ModelArchetype, UnitAnimState } from '../types/game';

export interface ProceduralRigParts {
  root: THREE.Group;
  body: THREE.Object3D;
  head?: THREE.Object3D;
  bulbOrBack?: THREE.Object3D;
  weaponArm?: THREE.Object3D;
  legs: THREE.Object3D[];
  spawnPoint: THREE.Object3D;
}

function mat(
  color: string,
  roughness = 0.55,
  metalness = 0.08,
  emissive?: string,
  emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: emissive ? new THREE.Color(emissive) : new THREE.Color(0x000000),
    emissiveIntensity,
  });
}

function enableShadows(group: THREE.Object3D) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

/**
 * Builds composite 3-12 part stylized procedural 3D characters, grounded at Y = 0 and facing +Z.
 * Every model includes a named "SpawnPoint" node for projectile origin extraction.
 */
export function buildProceduralModel(
  archetype: ModelArchetype,
  primaryColor: string,
  accentColor: string,
): ProceduralRigParts {
  const root = new THREE.Group();
  root.name = `Procedural_${archetype}`;

  const body = new THREE.Group();
  body.name = 'BodyGroup';
  root.add(body);

  const spawnPoint = new THREE.Object3D();
  spawnPoint.name = 'SpawnPoint';

  const legs: THREE.Object3D[] = [];
  let head: THREE.Object3D | undefined;
  let bulbOrBack: THREE.Object3D | undefined;
  let weaponArm: THREE.Object3D | undefined;

  if (archetype === 'quadruped_flora') {
    // Bulbasaur quadruped botanical rig
    const skinMat = mat('#5eead4', 0.65, 0.05);
    const spotMat = mat('#0f766e', 0.72, 0.05);
    const bulbMat = mat('#22c55e', 0.55, 0.05);
    const bulbTipMat = mat('#86efac', 0.4, 0.05);
    const eyeMat = mat('#ef4444', 0.25, 0.1, '#ef4444', 0.25);

    const torso = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 12),
      skinMat,
    );
    torso.scale.set(1.0, 0.85, 1.25);
    torso.position.set(0, 0.34, 0);
    body.add(torso);

    const spot1 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), spotMat);
    spot1.position.set(0.24, 0.36, 0.1);
    spot1.scale.set(0.5, 1, 1);
    body.add(spot1);
    const spot2 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), spotMat);
    spot2.position.set(-0.24, 0.32, -0.08);
    spot2.scale.set(0.5, 1, 1);
    body.add(spot2);

    const headGroup = new THREE.Group();
    headGroup.name = 'HeadGroup';
    headGroup.position.set(0, 0.4, 0.32);
    const cranium = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.3, 0.34),
      skinMat,
    );
    headGroup.add(cranium);

    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 6), skinMat);
    earL.position.set(0.16, 0.18, -0.04);
    earL.rotation.z = -0.3;
    headGroup.add(earL);
    const earR = earL.clone();
    earR.position.x = -0.16;
    earR.rotation.z = 0.3;
    headGroup.add(earR);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    eyeL.position.set(0.12, 0.04, 0.17);
    headGroup.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = -0.12;
    headGroup.add(eyeR);

    spawnPoint.position.set(0, -0.04, 0.24);
    headGroup.add(spawnPoint);
    body.add(headGroup);
    head = headGroup;

    const bulbGroup = new THREE.Group();
    bulbGroup.name = 'BulbGroup';
    bulbGroup.position.set(0, 0.56, -0.08);
    const bulbCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.44, 10),
      bulbMat,
    );
    bulbCore.position.y = 0.18;
    bulbGroup.add(bulbCore);

    const bulbBase = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 10),
      bulbMat,
    );
    bulbBase.scale.set(1.05, 0.78, 1.05);
    bulbGroup.add(bulbBase);

    const budTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.18, 8),
      bulbTipMat,
    );
    budTip.position.y = 0.4;
    bulbGroup.add(budTip);
    body.add(bulbGroup);
    bulbOrBack = bulbGroup;

    const legOffsets: [number, number][] = [
      [0.2, 0.22],
      [-0.2, 0.22],
      [0.2, -0.2],
      [-0.2, -0.2],
    ];
    legOffsets.forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.06, 0.26, 8),
        skinMat,
      );
      leg.position.set(lx, 0.13, lz);
      body.add(leg);
      legs.push(leg);
    });
  } else if (archetype === 'flame_lizard') {
    // Charmander template: orange body, cream belly, flame tail
    const orangeMat = mat('#fb923c', 0.55, 0.05);
    const bellyMat = mat('#fef08a', 0.65, 0.04);
    const flameMat = mat('#f97316', 0.25, 0.1, '#ef4444', 0.9);
    const eyeMat = mat('#0f172a', 0.2, 0.1);

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.2, 0.26, 6, 12),
      orangeMat,
    );
    torso.position.set(0, 0.38, 0);
    body.add(torso);

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 10, 10),
      bellyMat,
    );
    belly.position.set(0, 0.36, 0.09);
    belly.scale.set(0.95, 1.2, 0.7);
    body.add(belly);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.68, 0.06);
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 12, 10),
      orangeMat,
    );
    headGroup.add(headMesh);
    const snout = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.16),
      orangeMat,
    );
    snout.position.set(0, -0.04, 0.13);
    headGroup.add(snout);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeMat);
    eyeL.position.set(0.08, 0.03, 0.16);
    headGroup.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = -0.08;
    headGroup.add(eyeR);
    spawnPoint.position.set(0, -0.04, 0.24);
    headGroup.add(spawnPoint);
    body.add(headGroup);
    head = headGroup;

    // Tail + Flame
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.26, -0.22);
    const tailStick = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.36, 8),
      orangeMat,
    );
    tailStick.rotation.x = -Math.PI / 2.6;
    tailStick.position.set(0, 0.08, -0.12);
    tailGroup.add(tailStick);
    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      flameMat,
    );
    flame.position.set(0, 0.25, -0.26);
    tailGroup.add(flame);
    body.add(tailGroup);
    bulbOrBack = flame;

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.24, 8), orangeMat);
    legL.position.set(0.11, 0.12, 0);
    body.add(legL);
    legs.push(legL);
    const legR = legL.clone();
    legR.position.x = -0.11;
    body.add(legR);
    legs.push(legR);
  } else if (archetype === 'water_turtle') {
    // Squirtle template: cyan body, brown shell, curled tail
    const cyanMat = mat('#38bdf8', 0.5, 0.05);
    const shellMat = mat('#92400e', 0.65, 0.08);
    const rimMat = mat('#fef3c7', 0.7, 0.05);
    const eyeMat = mat('#7f1d1d', 0.2, 0.1);

    const torso = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 10),
      rimMat,
    );
    torso.position.set(0, 0.36, 0.04);
    torso.scale.set(0.95, 1.15, 0.85);
    body.add(torso);

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 12, 10),
      shellMat,
    );
    shell.position.set(0, 0.38, -0.08);
    shell.scale.set(1.0, 1.15, 0.7);
    body.add(shell);
    bulbOrBack = shell;

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.68, 0.08);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), cyanMat);
    headGroup.add(cranium);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), eyeMat);
    eyeL.position.set(0.08, 0.03, 0.16);
    headGroup.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = -0.08;
    headGroup.add(eyeR);
    spawnPoint.position.set(0, -0.03, 0.22);
    headGroup.add(spawnPoint);
    body.add(headGroup);
    head = headGroup;

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.24, 8), cyanMat);
    legL.position.set(0.11, 0.12, 0.03);
    body.add(legL);
    legs.push(legL);
    const legR = legL.clone();
    legR.position.x = -0.11;
    body.add(legR);
    legs.push(legR);
  } else if (archetype === 'electric_mouse') {
    // Pikachu template: yellow body, red cheeks, pointed black-tipped ears
    const yellowMat = mat('#facc15', 0.5, 0.05);
    const cheekMat = mat('#ef4444', 0.35, 0.05, '#ef4444', 0.35);
    const tipMat = mat('#0f172a', 0.5, 0.1);

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.18, 0.22, 6, 12),
      yellowMat,
    );
    torso.position.set(0, 0.34, 0);
    body.add(torso);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.62, 0.04);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), yellowMat);
    headGroup.add(cranium);

    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), cheekMat);
    cheekL.position.set(0.13, -0.04, 0.13);
    headGroup.add(cheekL);
    const cheekR = cheekL.clone();
    cheekR.position.x = -0.13;
    headGroup.add(cheekR);

    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 6), yellowMat);
    earL.position.set(0.12, 0.24, -0.02);
    earL.rotation.z = -0.4;
    headGroup.add(earL);
    const earTipL = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 6), tipMat);
    earTipL.position.set(0.16, 0.33, -0.02);
    earTipL.rotation.z = -0.4;
    headGroup.add(earTipL);

    const earR = earL.clone();
    earR.position.x = -0.12;
    earR.rotation.z = 0.4;
    headGroup.add(earR);
    const earTipR = earTipL.clone();
    earTipR.position.x = -0.16;
    earTipR.rotation.z = 0.4;
    headGroup.add(earTipR);

    spawnPoint.position.set(0, 0, 0.22);
    headGroup.add(spawnPoint);
    body.add(headGroup);
    head = headGroup;

    // Lightning Tail
    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.32, 0.14),
      yellowMat,
    );
    tail.position.set(0, 0.36, -0.24);
    tail.rotation.x = -0.5;
    body.add(tail);
    bulbOrBack = tail;

    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.2, 8), yellowMat);
    legL.position.set(0.1, 0.1, 0);
    body.add(legL);
    legs.push(legL);
    const legR = legL.clone();
    legR.position.x = -0.1;
    body.add(legR);
    legs.push(legR);
  } else if (archetype === 'mech_turret') {
    const armorMat = mat(primaryColor, 0.32, 0.78);
    const darkSteel = mat('#1e293b', 0.45, 0.85);
    const glowMat = mat('#fde047', 0.2, 0.2, '#f59e0b', 0.9);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.38, 0.18, 8),
      darkSteel,
    );
    base.position.y = 0.09;
    body.add(base);

    const turretHead = new THREE.Group();
    turretHead.position.y = 0.36;
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.32, 0.44),
      armorMat,
    );
    turretHead.add(housing);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.06),
      glowMat,
    );
    visor.position.set(0, 0.06, 0.22);
    turretHead.add(visor);

    const barrelGroup = new THREE.Group();
    const barrelL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.48, 10),
      darkSteel,
    );
    barrelL.rotation.x = Math.PI / 2;
    barrelL.position.set(0.11, -0.02, 0.32);
    barrelGroup.add(barrelL);

    const barrelR = barrelL.clone();
    barrelR.position.x = -0.11;
    barrelGroup.add(barrelR);

    spawnPoint.position.set(0, -0.02, 0.56);
    barrelGroup.add(spawnPoint);
    turretHead.add(barrelGroup);

    body.add(turretHead);
    head = turretHead;
    weaponArm = barrelGroup;
  } else if (archetype === 'enemy_wisp') {
    // Gastly: Glowing spooky dark purple orb with floating misty rings and glowing eyes
    const coreMat = mat('#3b0764', 0.25, 0.2, '#581c87', 0.9);
    const mistMat = mat('#9333ea', 0.4, 0.1, '#a855f7', 0.5);
    const eyeMat = mat('#ffffff', 0.2, 0.1, '#ffffff', 0.6);
    const pupilMat = mat('#dc2626', 0.1, 0.2, '#ef4444', 0.9);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), coreMat);
    orb.position.y = 0.52;
    body.add(orb);
    head = orb;

    // Misty gas shroud
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.035, 8, 20),
      mistMat,
    );
    ring1.position.y = 0.52;
    ring1.rotation.x = Math.PI / 3;
    body.add(ring1);
    bulbOrBack = ring1;

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.025, 8, 18),
      mistMat,
    );
    ring2.position.y = 0.54;
    ring2.rotation.y = Math.PI / 4;
    body.add(ring2);

    // Glowing eyes
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    eyeL.position.set(0.1, 0.56, 0.24);
    eyeL.scale.set(1.4, 0.9, 0.8);
    body.add(eyeL);
    const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), pupilMat);
    pupilL.position.set(0.1, 0.56, 0.27);
    body.add(pupilL);

    const eyeR = eyeL.clone();
    eyeR.position.x = -0.1;
    body.add(eyeR);
    const pupilR = pupilL.clone();
    pupilR.position.x = -0.1;
    body.add(pupilR);

    spawnPoint.position.set(0, 0.52, 0.35);
    body.add(spawnPoint);
  } else if (archetype === 'enemy_scout') {
    // Rattata: Grounded agile quadruped purple rodent with big ears, buck teeth, and curved tail
    const furMat = mat('#7e22ce', 0.65, 0.05);
    const bellyMat = mat('#f3e8ff', 0.75, 0.05);
    const innerEarMat = mat('#f472b6', 0.6, 0.05);
    const eyeMat = mat('#ef4444', 0.2, 0.2, '#ef4444', 0.6);
    const teethMat = mat('#ffffff', 0.3, 0.1);

    // Torso
    const torso = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 14, 12),
      furMat,
    );
    torso.scale.set(0.9, 0.82, 1.3);
    torso.position.set(0, 0.2, 0);
    body.add(torso);

    const belly = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 10),
      bellyMat,
    );
    belly.scale.set(0.85, 0.65, 1.1);
    belly.position.set(0, 0.15, 0.02);
    body.add(belly);

    // 4 Grounded paws
    const legGeo = new THREE.CylinderGeometry(0.04, 0.045, 0.14, 6);
    const legFL = new THREE.Mesh(legGeo, furMat);
    legFL.position.set(0.11, 0.07, 0.14);
    body.add(legFL);
    legs.push(legFL);

    const legFR = legFL.clone();
    legFR.position.x = -0.11;
    body.add(legFR);
    legs.push(legFR);

    const legBL = new THREE.Mesh(legGeo, furMat);
    legBL.position.set(0.12, 0.07, -0.14);
    body.add(legBL);
    legs.push(legBL);

    const legBR = legBL.clone();
    legBR.position.x = -0.12;
    body.add(legBR);
    legs.push(legBR);

    // Head group
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.26, 0.2);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), furMat);
    headGroup.add(skull);

    // Snout & buck teeth
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.13, 8), furMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.02, 0.12);
    headGroup.add(snout);

    const toothL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, 0.015), teethMat);
    toothL.position.set(0.02, -0.07, 0.17);
    headGroup.add(toothL);
    const toothR = toothL.clone();
    toothR.position.x = -0.02;
    headGroup.add(toothR);

    // Rounded Ears with pink interior
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.12, 6), furMat);
    earL.position.set(0.1, 0.11, -0.02);
    earL.rotation.z = -0.4;
    headGroup.add(earL);

    const innerL = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 6), innerEarMat);
    innerL.position.set(0.09, 0.11, 0.01);
    innerL.rotation.z = -0.4;
    headGroup.add(innerL);

    const earR = earL.clone();
    earR.position.x = -0.1;
    earR.rotation.z = 0.4;
    headGroup.add(earR);

    const innerR = innerL.clone();
    innerR.position.x = -0.09;
    innerR.rotation.z = 0.4;
    headGroup.add(innerR);

    // Eyes
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), eyeMat);
    eyeL.position.set(0.08, 0.03, 0.09);
    headGroup.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = -0.08;
    headGroup.add(eyeR);

    // Curly tail
    const tail = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.025, 6, 14, Math.PI * 1.3),
      furMat,
    );
    tail.position.set(0, 0.28, -0.22);
    tail.rotation.y = Math.PI / 2;
    tail.rotation.x = 0.4;
    body.add(tail);
    bulbOrBack = tail;

    spawnPoint.position.set(0, 0.0, 0.22);
    headGroup.add(spawnPoint);

    body.add(headGroup);
    head = headGroup;
  } else if (archetype === 'enemy_armored') {
    // Onix: Grounded segmented boulder rock snake with stony horn
    const rockMat = mat('#94a3b8', 0.9, 0.12);
    const darkRockMat = mat('#64748b', 0.92, 0.1);
    const eyeMat = mat('#f8fafc', 0.25, 0.1, '#ffffff', 0.4);

    // Segment 0: Head boulder
    const headRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), rockMat);
    headRock.position.set(0, 0.24, 0.28);
    headRock.scale.set(1.0, 0.95, 1.15);
    body.add(headRock);
    head = headRock;

    // Rock Horn
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 6), darkRockMat);
    horn.position.set(0, 0.24, 0.02);
    horn.rotation.x = -0.2;
    headRock.add(horn);

    // Eyes
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.05), eyeMat);
    eyeL.position.set(0.14, 0.04, 0.15);
    headRock.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = -0.14;
    headRock.add(eyeR);

    // Segments 1 to 4 trailing behind on the floor
    const segSizes = [0.19, 0.15, 0.12, 0.085];
    const segOffsets = [0.0, -0.25, -0.47, -0.66];
    segSizes.forEach((rad, idx) => {
      const segMesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rad, 0),
        idx % 2 === 0 ? darkRockMat : rockMat,
      );
      segMesh.position.set(
        Math.sin(idx * 0.9) * 0.04,
        rad * 0.92,
        segOffsets[idx],
      );
      body.add(segMesh);
    });

    bulbOrBack = headRock;
    spawnPoint.position.set(0, 0.24, 0.48);
    body.add(spawnPoint);
  } else if (archetype === 'enemy_boss') {
    // Tyranitar: Armored apex reptilian dinosaur boss with spikes and stomping legs
    const armorMat = mat('#3f6212', 0.65, 0.25);
    const chestMat = mat('#1e293b', 0.45, 0.4, '#0f172a', 0.3);
    const hornMat = mat('#14532d', 0.6, 0.3);
    const eyeMat = mat('#dc2626', 0.2, 0.2, '#ef4444', 0.85);

    // Powerful Stomping Legs grounded at Y = 0
    const legGeo = new THREE.CylinderGeometry(0.13, 0.16, 0.38, 8);
    const legL = new THREE.Mesh(legGeo, armorMat);
    legL.position.set(0.2, 0.19, 0);
    body.add(legL);
    legs.push(legL);

    const legR = legL.clone();
    legR.position.x = -0.2;
    body.add(legR);
    legs.push(legR);

    // Heavy Dinosaur Torso
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.52, 0.36),
      armorMat,
    );
    torso.position.set(0, 0.56, 0);
    body.add(torso);

    // Black Diamond chest plate
    const chestPlate = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.12, 0),
      chestMat,
    );
    chestPlate.position.set(0, 0.58, 0.19);
    chestPlate.scale.set(1.1, 1.4, 0.4);
    body.add(chestPlate);

    // Tail
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.68, 8),
      armorMat,
    );
    tail.position.set(0, 0.34, -0.42);
    tail.rotation.x = -Math.PI / 3;
    body.add(tail);
    bulbOrBack = tail;

    // Head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.92, 0.08);
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.34), armorMat);
    headGroup.add(helm);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.18), armorMat);
    snout.position.set(0, -0.06, 0.22);
    headGroup.add(snout);

    // Head horns
    const hornCenter = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 5), hornMat);
    hornCenter.position.set(0, 0.2, 0);
    headGroup.add(hornCenter);

    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 5), hornMat);
    hornL.position.set(0.15, 0.16, -0.05);
    hornL.rotation.z = -0.4;
    headGroup.add(hornL);

    const hornR = hornL.clone();
    hornR.position.x = -0.15;
    hornR.rotation.z = 0.4;
    headGroup.add(hornR);

    // Eyes
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat);
    eyeL.position.set(0.12, 0.02, 0.14);
    headGroup.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = -0.12;
    headGroup.add(eyeR);

    body.add(headGroup);
    head = headGroup;

    // Clawed Arms raised forward in combat stance
    const armGeo = new THREE.BoxGeometry(0.11, 0.28, 0.11);
    const armL = new THREE.Mesh(armGeo, armorMat);
    armL.position.set(0.3, 0.58, 0.12);
    armL.rotation.x = -0.55;
    body.add(armL);
    weaponArm = armL;

    const armR = armL.clone();
    armR.position.x = -0.3;
    body.add(armR);

    spawnPoint.position.set(0, 0.0, 0.35);
    headGroup.add(spawnPoint);
  } else {
    // Stylized Bipedal Pokemon/Hero Rig (Scyther, Lucario, Gardevoir, Gengar, Greninja, Metagross, etc.)
    const suitMat = mat(primaryColor, 0.48, 0.22);
    const trimMat = mat(accentColor, 0.35, 0.55);
    const skinMat = mat('#e2e8f0', 0.6, 0.1);
    const glowMat = mat('#ffffff', 0.2, 0.2, primaryColor, 0.75);

    const isHeavy = archetype === 'enemy_armored' || archetype === 'enemy_boss';
    const scaleW = archetype === 'enemy_boss' ? 1.35 : isHeavy ? 1.15 : 1.0;

    const legL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07 * scaleW, 0.06 * scaleW, 0.32, 8),
      trimMat,
    );
    legL.position.set(0.11 * scaleW, 0.16, 0);
    body.add(legL);
    legs.push(legL);

    const legR = legL.clone();
    legR.position.x = -0.11 * scaleW;
    body.add(legR);
    legs.push(legR);

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.34 * scaleW, 0.38, 0.24 * scaleW),
      suitMat,
    );
    torso.position.y = 0.48;
    body.add(torso);

    const crest = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.08 * scaleW, 0),
      glowMat,
    );
    crest.position.set(0, 0.5, 0.13 * scaleW);
    body.add(crest);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.78, 0);
    const helm = new THREE.Mesh(
      new THREE.BoxGeometry(0.24 * scaleW, 0.24, 0.24 * scaleW),
      archetype === 'enemy_scout' || archetype === 'wild_beast' ? suitMat : skinMat,
    );
    headGroup.add(helm);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.2 * scaleW, 0.06, 0.05),
      glowMat,
    );
    visor.position.set(0, 0.02, 0.12 * scaleW);
    headGroup.add(visor);

    if (archetype === 'blade_samurai' || archetype === 'enemy_boss') {
      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 5), trimMat);
      hornL.position.set(0.12 * scaleW, 0.15, 0.04);
      hornL.rotation.z = -0.4;
      headGroup.add(hornL);
      const hornR = hornL.clone();
      hornR.position.x = -0.12 * scaleW;
      hornR.rotation.z = 0.4;
      headGroup.add(hornR);
    } else if (archetype === 'arcane_mage' || archetype === 'support_druid') {
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.22, 6),
        trimMat,
      );
      crown.position.y = 0.18;
      headGroup.add(crown);
    }

    body.add(headGroup);
    head = headGroup;

    const armGroup = new THREE.Group();
    armGroup.position.set(0.24 * scaleW, 0.56, 0.05);
    const armMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.26, 0.09),
      trimMat,
    );
    armMesh.position.y = -0.08;
    armGroup.add(armMesh);

    if (archetype === 'blade_samurai' || archetype === 'wild_beast') {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.07, 0.52),
        glowMat,
      );
      blade.position.set(0, -0.14, 0.26);
      armGroup.add(blade);
      spawnPoint.position.set(0, -0.14, 0.52);
    } else if (archetype === 'ranger_archer') {
      const bow = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.025, 6, 12, Math.PI),
        trimMat,
      );
      bow.rotation.y = Math.PI / 2;
      bow.position.set(0, -0.08, 0.2);
      armGroup.add(bow);
      spawnPoint.position.set(0, -0.08, 0.34);
    } else if (
      archetype === 'arcane_mage' ||
      archetype === 'support_druid'
    ) {
      const staff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.65, 8),
        trimMat,
      );
      staff.position.set(0, 0.05, 0.15);
      armGroup.add(staff);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.09, 0),
        glowMat,
      );
      gem.position.set(0, 0.4, 0.15);
      armGroup.add(gem);
      spawnPoint.position.set(0, 0.4, 0.25);
    } else {
      const rifle = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.1, 0.42),
        trimMat,
      );
      rifle.position.set(0, -0.08, 0.22);
      armGroup.add(rifle);
      spawnPoint.position.set(0, -0.08, 0.44);
    }

    armGroup.add(spawnPoint);
    body.add(armGroup);
    weaponArm = armGroup;

    const offArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.24, 0.09),
      suitMat,
    );
    offArm.position.set(-0.24 * scaleW, 0.48, 0);
    body.add(offArm);
  }

  enableShadows(root);
  return {
    root,
    body,
    head,
    bulbOrBack,
    weaponArm,
    legs,
    spawnPoint,
  };
}

export function applyProceduralAnimation(
  rig: ProceduralRigParts,
  state: UnitAnimState,
  time: number,
  pulse: number,
  attackSpeed = 1,
) {
  const { body, head, bulbOrBack, weaponArm, legs } = rig;
  body.position.set(0, 0, 0);
  body.rotation.set(0, 0, 0);
  body.scale.set(1, 1, 1);

  if (head) head.rotation.set(0, 0, 0);
  if (bulbOrBack) bulbOrBack.scale.set(1, 1, 1);
  if (weaponArm) weaponArm.rotation.set(0, 0, 0);
  legs.forEach((l) => l.rotation.set(0, 0, 0));

  if (state === 'Idle') {
    const breathe = Math.sin(time * 2.4) * 0.025;
    body.position.y = breathe;
    if (bulbOrBack) {
      bulbOrBack.scale.set(1 + breathe, 1 - breathe * 0.6, 1 + breathe);
    }
    if (weaponArm) {
      weaponArm.rotation.x = Math.sin(time * 2.0) * 0.06;
    }
  } else if (state === 'Walk') {
    const stride = Math.sin(time * 8.5);
    body.position.y = Math.abs(stride) * 0.055;
    body.rotation.z = stride * 0.05;
    if (legs.length === 4) {
      // Quadruped diagonal trot (FL + BR together, FR + BL together)
      legs[0].rotation.x = stride * 0.45;
      legs[1].rotation.x = -stride * 0.45;
      legs[2].rotation.x = -stride * 0.45;
      legs[3].rotation.x = stride * 0.45;
    } else if (legs.length === 0) {
      // Slithering creature / floating orb: serpentine wave motion
      body.rotation.y = Math.sin(time * 5.2) * 0.16;
    } else {
      legs.forEach((leg, i) => {
        const sign = i % 2 === 0 ? 1 : -1;
        leg.rotation.x = stride * 0.52 * sign;
      });
    }
    if (weaponArm) weaponArm.rotation.x = -stride * 0.3;
  } else if (state === 'Attack_Basic') {
    const swing = Math.sin(pulse * Math.PI * Math.max(1, attackSpeed * 0.9));
    body.position.z = swing * 0.14;
    body.rotation.x = swing * 0.18;
    if (head) head.rotation.x = swing * 0.22;
    if (weaponArm) weaponArm.rotation.x = -swing * 0.85;
  } else if (state === 'Attack_Special') {
    const burst = Math.sin(pulse * Math.PI);
    body.position.y = burst * 0.22;
    body.scale.set(1 + burst * 0.12, 1 - burst * 0.06, 1 + burst * 0.12);
    if (bulbOrBack) {
      bulbOrBack.scale.setScalar(1 + burst * 0.35);
      bulbOrBack.rotation.y = time * 4;
    }
    if (weaponArm) weaponArm.rotation.x = -burst * 1.25;
  } else if (state === 'Evolve_Up') {
    const lift = Math.sin(pulse * Math.PI);
    body.position.y = lift * 0.38;
    body.rotation.y = (1 - pulse) * Math.PI * 2;
    const s = 1 + lift * 0.22;
    body.scale.set(s, s, s);
  } else if (state === 'Faint') {
    const fall = 1 - pulse;
    body.rotation.x = fall * (Math.PI / 2);
    body.position.y = -fall * 0.15;
    body.scale.setScalar(Math.max(0.1, 1 - fall * 0.5));
  }
}
