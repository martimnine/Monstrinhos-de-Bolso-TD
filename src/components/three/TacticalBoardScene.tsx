import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  CLASS_META,
  FACTION_META,
  FIRERED_ROOM_OFFSET_X,
  FIRERED_ROOM_OFFSET_Z,
  FIRERED_ROOM_SCALE,
  LORELEI_GLB_SCALE,
  MAP_OBSTACLES,
  PATH_WAYPOINTS,
  POKECENTER_SCALE,
  STAGES,
} from '../../game/constants';
import {
  canCaptureEnemy,
  computeEffectiveUnitStats,
  computeSupportAuraForSlot,
  getCharacterDef,
  isValidTowerPlacement,
} from '../../game/rules';
import { loadMapGlbFromUrl } from '../../three/glbManager';
import {
  createContactShadowTexture,
  createPathTexture,
  createTerrainTexture,
} from '../../three/proceduralTextures';
import type {
  ActiveSynergy,
  EnemyInstance,
  GlbCustomAsset,
  MapObstacle,
  OwnedUnit,
  ParticleBurst,
  PlacedTower,
  ProjectileInstance,
  StageDef,
  StageId,
} from '../../types/game';
import { SceneEnvironment } from './SceneEnvironment';
import { UnitModel3D } from './UnitModel3D';

interface TacticalBoardSceneProps {
  stageId: StageId;
  isSoftwareGl: boolean;
  isTitleMode: boolean;
  isPaused: boolean;
  speedMultiplier: 1 | 2;
  lives: number;
  maxLives: number;
  captureCharges: number;
  recruitMode: boolean;
  selectedSlotId: string | null;
  selectedTeamUnitId: string | null;
  placedTowers: PlacedTower[];
  ownedUnits: OwnedUnit[];
  synergies: ActiveSynergy[];
  enemies: EnemyInstance[];
  projectiles: ProjectileInstance[];
  particles: ParticleBurst[];
  customGlbs: Record<string, GlbCustomAsset>;
  cameraPresetNonce: number;
  onSelectTower: (slotId: string) => void;
  onPlaceTowerAt: (x: number, z: number) => void;
  onClearSelection: () => void;
  onCaptureEnemy: (enemyId: string) => void;
  onStepSimulation: (dt: number) => void;
  onUpdateSpawnPoint: (
    slotId: string,
    worldPos: [number, number, number],
  ) => void;
}

const CameraRig: React.FC<{
  stageId: StageId;
  isTitleMode: boolean;
  cameraPresetNonce: number;
  isSoftwareGl: boolean;
}> = ({ stageId, isTitleMode, cameraPresetNonce, isSoftwareGl }) => {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const lastResetRef = useRef(cameraPresetNonce);
  const lastStageRef = useRef(stageId);
  const initializedAspectRef = useRef<boolean | null>(null);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const isPortrait = state.size.width < state.size.height;

    if (isTitleMode) {
      const t = state.clock.elapsedTime * 0.22;
      const radius =
        stageId === 'bloons-meadow'
          ? isPortrait
            ? 13.8
            : 9.8
          : isPortrait
            ? 13.2
            : 9.8;
      state.camera.position.x = Math.sin(t) * radius;
      state.camera.position.z = Math.cos(t) * radius;
      state.camera.position.y =
        stageId === 'bloons-meadow'
          ? isPortrait
            ? 10.2
            : 7.6
          : isPortrait
            ? 10.6
            : 7.8;
      state.camera.lookAt(0, 0.2, 0.2);
      return;
    }

    if (
      initializedAspectRef.current !== isPortrait ||
      lastResetRef.current !== cameraPresetNonce ||
      lastStageRef.current !== stageId
    ) {
      initializedAspectRef.current = isPortrait;
      lastResetRef.current = cameraPresetNonce;
      lastStageRef.current = stageId;
      if (stageId === 'firered-room') {
        if (isPortrait) {
          state.camera.position.set(0, 27.5, 19.5);
        } else {
          state.camera.position.set(0, 9.6, 8.8);
        }
        if (controlsRef.current) {
          controlsRef.current.target.set(0, 0.2, 0.15);
          controlsRef.current.update();
        }
      } else if (stageId === 'firered-lorelei') {
        if (isPortrait) {
          state.camera.position.set(0, 28.0, 20.5);
        } else {
          state.camera.position.set(0, 10.8, 10.4);
        }
        if (controlsRef.current) {
          controlsRef.current.target.set(0, 0.2, 0.0);
          controlsRef.current.update();
        }
      } else if (stageId === 'firered-pokecenter') {
        if (isPortrait) {
          state.camera.position.set(0, 28.0, 19.8);
        } else {
          state.camera.position.set(0, 10.6, 9.8);
        }
        if (controlsRef.current) {
          controlsRef.current.target.set(0, 0.2, 0.15);
          controlsRef.current.update();
        }
      } else {
        if (isPortrait) {
          state.camera.position.set(0, 22.0, 17.5);
        } else {
          state.camera.position.set(0, 10.6, 10.2);
        }
        if (controlsRef.current) {
          controlsRef.current.target.set(0, 0.0, 0.8);
          controlsRef.current.update();
        }
      }
    }

    if (controlsRef.current && !isSoftwareGl) {
      controlsRef.current.update();
    }
    void dt;
  });

  if (isTitleMode) return null;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping={!isSoftwareGl}
      dampingFactor={0.08}
      minDistance={6.5}
      maxDistance={38}
      minPolarAngle={Math.PI * 0.16}
      maxPolarAngle={Math.PI * 0.39}
      minAzimuthAngle={-Math.PI * 0.35}
      maxAzimuthAngle={Math.PI * 0.35}
      target={stageId === 'bloons-meadow' ? [0, 0.0, 0.8] : [0, 0.2, 0.1]}
    />
  );
};

const GradientRangeCircle: React.FC<{
  radius: number;
  color: string;
  opacityScale?: number;
}> = ({ radius, color, opacityScale = 1 }) => {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uOpacity: { value: opacityScale },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float r = length(vUv - vec2(0.5)) * 2.0;
            if (r > 1.0) discard;
            float innerFill = 0.025 * (1.0 - smoothstep(0.68, 0.96, r));
            float outerGrad = pow(smoothstep(0.74, 0.985, r), 1.9) * 0.22;
            float thinRim = smoothstep(0.974, 0.99, r) * (1.0 - smoothstep(0.994, 1.0, r)) * 0.85;
            float alpha = (innerFill + outerGrad + thinRim) * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      }),
    [],
  );

  useEffect(() => {
    material.uniforms.uColor.value.set(color);
    material.uniforms.uOpacity.value = opacityScale;
  }, [color, opacityScale, material]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      scale={[radius, radius, 1]}
      renderOrder={3}
      material={material}
    >
      <circleGeometry args={[1, 72]} />
    </mesh>
  );
};

const DefenseShield3D: React.FC<{
  position: [number, number, number];
  color: string;
  scale?: number;
}> = ({ position, color, scale = 1 }) => {
  const shieldRef = useRef<THREE.Group>(null);
  const shieldGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.26);
    s.lineTo(0.22, 0.18);
    s.quadraticCurveTo(0.22, -0.08, 0, -0.28);
    s.quadraticCurveTo(-0.22, -0.08, -0.22, 0.18);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.07,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.018,
      bevelThickness: 0.018,
    });
    geo.center();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      shieldGeo.dispose();
    };
  }, [shieldGeo]);

  useFrame((state) => {
    if (!shieldRef.current) return;
    const t = state.clock.elapsedTime;
    shieldRef.current.rotation.y = Math.sin(t * 1.1) * 0.45 + t * 0.55;
    shieldRef.current.position.y = position[1] + Math.sin(t * 2.4) * 0.07;
  });

  return (
    <group ref={shieldRef} position={position} scale={scale}>
      <mesh geometry={shieldGeo} castShadow>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.7}
          roughness={0.25}
          metalness={0.35}
        />
      </mesh>
      <mesh position={[0, 0, 0.06]}>
        <boxGeometry args={[0.06, 0.22, 0.025]} />
        <meshStandardMaterial
          color="#f8fafc"
          emissive="#ffffff"
          emissiveIntensity={0.4}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0, 0.02, 0.06]}>
        <boxGeometry args={[0.18, 0.055, 0.025]} />
        <meshStandardMaterial
          color="#f8fafc"
          emissive="#ffffff"
          emissiveIntensity={0.4}
          roughness={0.3}
        />
      </mesh>
    </group>
  );
};

interface PathChevronItem {
  baseX: number;
  baseZ: number;
  dirX: number;
  dirZ: number;
  rotY: number;
  phase: number;
}

const AnimatedPathChevrons: React.FC<{
  waypoints: [number, number, number][];
  y: number;
  color: string;
  spacing?: number;
  size?: number;
}> = ({ waypoints, y, color, spacing = 0.85, size = 1 }) => {
  const chevronGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.14 * size);
    shape.lineTo(0.13 * size, -0.04 * size);
    shape.lineTo(0.08 * size, -0.09 * size);
    shape.lineTo(0, 0.03 * size);
    shape.lineTo(-0.08 * size, -0.09 * size);
    shape.lineTo(-0.13 * size, -0.04 * size);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, [size]);

  useEffect(() => {
    return () => {
      chevronGeo.dispose();
    };
  }, [chevronGeo]);

  const items = useMemo<PathChevronItem[]>(() => {
    const markers: PathChevronItem[] = [];
    let runningIndex = 0;
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const dirX = dx / len;
      const dirZ = dz / len;
      const rotY = Math.atan2(dx, dz);
      const count = Math.max(1, Math.floor(len / spacing));
      for (let k = 1; k <= count; k++) {
        const t = k / (count + 1);
        markers.push({
          baseX: a[0] + dx * t,
          baseZ: a[2] + dz * t,
          dirX,
          dirZ,
          rotY,
          phase: runningIndex * 0.45,
        });
        runningIndex += 1;
      }
    }
    return markers;
  }, [waypoints, spacing]);

  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const matRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const mesh = meshRefs.current[i];
      const mat = matRefs.current[i];
      if (!mesh || !mat) continue;
      const wave = (Math.sin(t * 3.4 - item.phase) + 1) * 0.5;
      const drift = ((t * 0.42 + i * 0.12) % 1 - 0.5) * 0.14;
      mesh.position.x = item.baseX + item.dirX * drift;
      mesh.position.z = item.baseZ + item.dirZ * drift;
      mat.opacity = 0.34 + wave * 0.56;
    }
  });

  return (
    <group>
      {items.map((m, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          geometry={chevronGeo}
          position={[m.baseX, y, m.baseZ]}
          rotation={[-Math.PI / 2, 0, m.rotY]}
          renderOrder={3}
        >
          <meshBasicMaterial
            ref={(el) => {
              matRefs.current[idx] = el;
            }}
            color={color}
            transparent
            opacity={0.72}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
};

const SimulationDriver: React.FC<{
  active: boolean;
  speedMultiplier: 1 | 2;
  onStepSimulation: (dt: number) => void;
}> = ({ active, speedMultiplier, onStepSimulation }) => {
  const stepRef = useRef(onStepSimulation);
  stepRef.current = onStepSimulation;

  useFrame((_state, rawDelta) => {
    if (!active) return;
    const clamped = Math.min(rawDelta, 0.05);
    stepRef.current(clamped * speedMultiplier);
  });

  return null;
};

const MeadowDioramaBoard: React.FC<{
  stage: StageDef;
  livesRatio: number;
  onGroundPointerMove: (e: ThreeEvent<PointerEvent>) => void;
  onGroundPointerLeave: () => void;
  onGroundClick: (e: ThreeEvent<MouseEvent>) => void;
}> = ({
  stage,
  livesRatio,
  onGroundPointerMove,
  onGroundPointerLeave,
  onGroundClick,
}) => {
  const terrainTex = useMemo(() => createTerrainTexture(), []);
  const pathTex = useMemo(() => createPathTexture(), []);
  const waypoints = stage.waypoints;
  const obstacles = stage.obstacles;

  const pathSegments = useMemo(() => {
    const segs: {
      pos: [number, number, number];
      len: number;
      rotY: number;
    }[] = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dz);
      segs.push({
        pos: [(a[0] + b[0]) / 2, 0.04, (a[2] + b[2]) / 2],
        len: len + 0.72,
        rotY: Math.atan2(dx, dz),
      });
    }
    return segs;
  }, [waypoints]);

  const scenicProps = useMemo(
    () =>
      obstacles.filter(
        (o: MapObstacle) => o.kind === 'tree' || o.kind === 'rock' || o.kind === 'bush' || o.kind === 'crystal' || o.kind === 'pillar',
      ),
    [obstacles],
  );

  const crystalRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (crystalRef.current) {
      crystalRef.current.rotation.y = state.clock.elapsedTime * 1.1;
      crystalRef.current.position.y =
        1.12 + Math.sin(state.clock.elapsedTime * 2.4) * 0.08;
    }
  });

  const startWp = waypoints[0];
  const endWp = waypoints[waypoints.length - 1];
  const startYaw =
    waypoints.length > 1
      ? Math.atan2(waypoints[1][0] - startWp[0], waypoints[1][2] - startWp[2])
      : 0;
  const beaconColor =
    livesRatio > 0.5 ? '#38bdf8' : livesRatio > 0.25 ? '#facc15' : '#ef4444';

  return (
    <group>
      {/* Bloons TD 6 Sunlit Meadow Turf (Free-form clickable surface) */}
      <mesh
        position={[0, -0.25, 0]}
        receiveShadow
        onPointerMove={onGroundPointerMove}
        onPointerLeave={onGroundPointerLeave}
        onClick={onGroundClick}
      >
        <boxGeometry args={[12.8, 0.55, 13.0]} />
        <meshStandardMaterial
          map={terrainTex}
          color="#ffffff"
          roughness={0.82}
          metalness={0.04}
        />
      </mesh>
      {/* Stylized Earth/Soil Rim */}
      <mesh position={[0, -0.75, 0]}>
        <boxGeometry args={[12.5, 0.5, 12.7]} />
        <meshStandardMaterial color="#854d27" roughness={0.92} />
      </mesh>
      <mesh position={[0, -1.8, 0]}>
        <cylinderGeometry args={[6.9, 2.4, 1.8, 8]} />
        <meshStandardMaterial color="#5c3317" roughness={0.92} />
      </mesh>

      {/* Sparkling Meadow Pond with Lilypads */}
      <group position={[4.5, 0.04, 1.8]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.35, 24]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0284c7"
            emissiveIntensity={0.22}
            roughness={0.18}
            metalness={0.25}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <ringGeometry args={[1.28, 1.5, 24]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
        </mesh>
        <mesh position={[-0.4, 0.02, 0.3]} rotation={[-Math.PI / 2, 0, 0.6]}>
          <circleGeometry args={[0.25, 10, 0, Math.PI * 1.75]} />
          <meshStandardMaterial color="#22c55e" roughness={0.65} />
        </mesh>
        <mesh position={[0.45, 0.02, -0.25]} rotation={[-Math.PI / 2, 0, 2.1]}>
          <circleGeometry args={[0.2, 10, 0, Math.PI * 1.75]} />
          <meshStandardMaterial color="#4ade80" roughness={0.65} />
        </mesh>
      </group>

      {/* High-Contrast Dark Curb + Earthy Cobble Trail */}
      {pathSegments.map((seg, idx) => (
        <group key={idx}>
          <mesh
            position={[seg.pos[0], 0.032, seg.pos[2]]}
            rotation={[0, seg.rotY, 0]}
            receiveShadow
          >
            <boxGeometry args={[1.26, 0.055, seg.len + 0.1]} />
            <meshStandardMaterial
              color="#3d2814"
              roughness={0.96}
              metalness={0}
            />
          </mesh>
          <mesh
            position={seg.pos}
            rotation={[0, seg.rotY, 0]}
            receiveShadow
            onPointerMove={onGroundPointerMove}
            onClick={onGroundClick}
          >
            <boxGeometry args={[1.08, 0.06, seg.len]} />
            <meshStandardMaterial
              map={pathTex}
              color="#ffffff"
              roughness={0.96}
              metalness={0}
            />
          </mesh>
        </group>
      ))}

      {waypoints.map((wp, idx) => (
        <group key={idx} position={[wp[0], 0, wp[2]]}>
          <mesh position={[0, 0.032, 0]} receiveShadow>
            <cylinderGeometry args={[0.67, 0.69, 0.055, 16]} />
            <meshStandardMaterial
              color="#3d2814"
              roughness={0.96}
              metalness={0}
            />
          </mesh>
          <mesh
            position={[0, 0.04, 0]}
            receiveShadow
            onPointerMove={onGroundPointerMove}
            onClick={onGroundClick}
          >
            <cylinderGeometry args={[0.58, 0.6, 0.06, 16]} />
            <meshStandardMaterial
              color="#7a5934"
              roughness={0.96}
              metalness={0}
            />
          </mesh>
        </group>
      ))}

      {/* Animated Flowing Directional Chevrons */}
      <AnimatedPathChevrons
        waypoints={waypoints}
        y={0.078}
        color="#fde047"
        spacing={1.05}
        size={1.05}
      />

      {/* Wooden Entry Arch Gate + Spawn Portal (Aligned exactly with start waypoint) */}
      <group position={[startWp[0], 0.05, startWp[2]]} rotation={[0, startYaw, 0]}>
        <mesh position={[-0.55, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 0.96, 8]} />
          <meshStandardMaterial color="#78350f" roughness={0.88} />
        </mesh>
        <mesh position={[0.55, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 0.96, 8]} />
          <meshStandardMaterial color="#78350f" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.94, 0]} castShadow>
          <boxGeometry args={[1.38, 0.22, 0.24]} />
          <meshStandardMaterial color="#92400e" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.35, 0.56, 22]} />
          <meshBasicMaterial color="#e879f9" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.42, 18]} />
          <meshStandardMaterial
            color="#9333ea"
            emissive="#a855f7"
            emissiveIntensity={0.85}
          />
        </mesh>
      </group>

      {/* Cheerful BTD6-Style Bastion Village Tower + Defense Shield at Exit */}
      <group position={[endWp[0], 0.05, endWp[2]]}>
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.68, 0.82, 0.56, 10]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.66, 0]} castShadow>
          <coneGeometry args={[0.82, 0.48, 10]} />
          <meshStandardMaterial color="#ef4444" roughness={0.58} />
        </mesh>
        <DefenseShield3D
          position={[0, 1.26, 0]}
          color={beaconColor}
          scale={1.18}
        />
        <mesh ref={crystalRef} position={[0, 1.12, 0]} visible={false}>
          <octahedronGeometry args={[0.1, 0]} />
          <meshBasicMaterial />
        </mesh>
      </group>

      {/* Rounded Stylized Trees, Rocks & Flower Bushes */}
      {scenicProps.map((p) =>
        p.kind === 'tree' ? (
          <group
            key={p.id}
            position={[p.x, 0.05, p.z]}
            scale={p.scale ?? 1}
          >
            <mesh position={[0, 0.34, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.18, 0.68, 8]} />
              <meshStandardMaterial color="#78350f" roughness={0.88} />
            </mesh>
            <mesh position={[0, 0.88, 0]} castShadow>
              <dodecahedronGeometry args={[0.52, 1]} />
              <meshStandardMaterial color="#16a34a" roughness={0.72} />
            </mesh>
            <mesh position={[0.2, 1.14, 0.1]} castShadow>
              <dodecahedronGeometry args={[0.34, 1]} />
              <meshStandardMaterial color="#22c55e" roughness={0.68} />
            </mesh>
          </group>
        ) : p.kind === 'bush' ? (
          <group
            key={p.id}
            position={[p.x, 0.05, p.z]}
            scale={p.scale ?? 1}
          >
            <mesh position={[0, 0.2, 0]} castShadow>
              <dodecahedronGeometry args={[0.3, 1]} />
              <meshStandardMaterial color="#15803d" roughness={0.75} />
            </mesh>
            <mesh position={[0.14, 0.32, 0.14]}>
              <sphereGeometry args={[0.07, 6, 6]} />
              <meshStandardMaterial color="#f472b6" roughness={0.5} />
            </mesh>
            <mesh position={[-0.14, 0.29, 0.1]}>
              <sphereGeometry args={[0.06, 6, 6]} />
              <meshStandardMaterial color="#facc15" roughness={0.5} />
            </mesh>
          </group>
        ) : (
          <mesh
            key={p.id}
            position={[p.x, 0.24, p.z]}
            scale={[
              p.scale ?? 1,
              (p.scale ?? 1) * 0.72,
              p.scale ?? 1,
            ]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[0.45, 0]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
        ),
      )}
    </group>
  );
};

const GLB_MAP_CONFIG: Partial<
  Record<
    StageId,
    {
      url: string;
      position: [number, number, number];
      scale: number;
      plinthSize: [number, number, number];
      plinthPos: [number, number, number];
      plinthColor: string;
      colliderSize: [number, number, number];
      trailColor: string;
    }
  >
> = {
  'firered-room': {
    url: '/maps/pokemon_firered_players_room.glb',
    position: [FIRERED_ROOM_OFFSET_X, 0, FIRERED_ROOM_OFFSET_Z],
    scale: FIRERED_ROOM_SCALE,
    plinthSize: [12.8, 0.48, 8.2],
    plinthPos: [0, -0.28, 0],
    plinthColor: '#25314d',
    colliderSize: [12.65, 0.08, 8.05],
    trailColor: '#fbbf24',
  },
  'firered-lorelei': {
    url: '/maps/pokemon_frlg_loreleis_arena.glb',
    position: [0, 0, 0],
    scale: LORELEI_GLB_SCALE,
    plinthSize: [11.9, 0.48, 10.55],
    plinthPos: [0, -0.34, 0],
    plinthColor: '#163554',
    colliderSize: [11.6, 0.08, 10.2],
    trailColor: '#38bdf8',
  },
  'firered-pokecenter': {
    url: '/maps/pokemon_center_scene.glb',
    position: [0, 0, 0],
    scale: POKECENTER_SCALE,
    plinthSize: [9.4, 0.48, 6.2],
    plinthPos: [0, -0.28, 0.06],
    plinthColor: '#3a223b',
    colliderSize: [9.8, 0.08, 6.4],
    trailColor: '#ec4899',
  },
  'map-5': {
    url: '/maps/pokemon_frlg_loreleis_arena.glb',
    position: [0, 0, 0],
    scale: LORELEI_GLB_SCALE,
    plinthSize: [11.9, 0.48, 10.55],
    plinthPos: [0, -0.34, 0],
    plinthColor: '#163554',
    colliderSize: [11.6, 0.08, 10.2],
    trailColor: '#38bdf8',
  },
  'map-15': {
    url: '/maps/pokemon_center_scene.glb',
    position: [0, 0, 0],
    scale: POKECENTER_SCALE,
    plinthSize: [9.4, 0.48, 6.2],
    plinthPos: [0, -0.28, 0.06],
    plinthColor: '#3a223b',
    colliderSize: [9.8, 0.08, 6.4],
    trailColor: '#ec4899',
  },
};

const GlbStageBoard: React.FC<{
  stageId: StageId;
  mapGlbUrl: string;
  livesRatio: number;
  onGroundPointerMove: (e: ThreeEvent<PointerEvent>) => void;
  onGroundPointerLeave: () => void;
  onGroundClick: (e: ThreeEvent<MouseEvent>) => void;
}> = ({
  stageId,
  mapGlbUrl,
  livesRatio,
  onGroundPointerMove,
  onGroundPointerLeave,
  onGroundClick,
}) => {
  const { invalidate } = useThree();
  const [mapScene, setMapScene] = useState<THREE.Group | null>(null);

  const isLorelei = stageId === 'firered-lorelei' || stageId === 'map-5';
  const isPokecenter = stageId === 'firered-pokecenter' || stageId === 'map-15';
  const scale = isLorelei ? LORELEI_GLB_SCALE : isPokecenter ? POKECENTER_SCALE : 1;
  const knownCfg = (GLB_MAP_CONFIG as Record<string, any>)[stageId];
  const cfg = {
    position: knownCfg?.position ?? ([0, 0, 0] as [number, number, number]),
    scale: knownCfg?.scale ?? scale,
    plinthSize: knownCfg?.plinthSize ?? (isPokecenter ? [9.4, 0.48, 6.2] : [12.2, 0.48, 11.2]),
    plinthPos: knownCfg?.plinthPos ?? ([0, -0.32, 0] as [number, number, number]),
    plinthColor: knownCfg?.plinthColor ?? (isPokecenter ? '#3a223b' : isLorelei ? '#163554' : '#1e293b'),
    colliderSize: knownCfg?.colliderSize ?? (isPokecenter ? [9.8, 0.08, 6.4] : [12.0, 0.08, 11.0]),
    trailColor: knownCfg?.trailColor ?? (isPokecenter ? '#ec4899' : isLorelei ? '#38bdf8' : '#38bdf8'),
  };

  useEffect(() => {
    let active = true;
    setMapScene(null);
    if (!mapGlbUrl) return;
    loadMapGlbFromUrl(mapGlbUrl)
      .then((scene) => {
        if (!active) return;
        setMapScene(scene);
        invalidate();
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mapGlbUrl, invalidate]);

  const stage = STAGES[stageId];
  const waypoints = stage.waypoints;
  const startWp = waypoints[0];
  const endWp = waypoints[waypoints.length - 1];
  const beaconColor =
    livesRatio > 0.5 ? '#38bdf8' : livesRatio > 0.25 ? '#facc15' : '#ef4444';

  const laneY = stageId === 'firered-lorelei' ? 0.09 : 0.019;
  const chevronY = stageId === 'firered-lorelei' ? 0.094 : 0.024;
  const ringY = stageId === 'firered-lorelei' ? 0.096 : 0.026;

  const laneSegments = useMemo(() => {
    const segs: {
      cx: number;
      cz: number;
      len: number;
      rotY: number;
    }[] = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = waypoints[i];
      const b = waypoints[i + 1];
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      segs.push({
        cx: (a[0] + b[0]) / 2,
        cz: (a[2] + b[2]) / 2,
        len,
        rotY: Math.atan2(dx, dz),
      });
    }
    return segs;
  }, [waypoints]);

  return (
    <group>
      {/* Clean Diorama Plinth */}
      <mesh position={cfg.plinthPos}>
        <boxGeometry args={cfg.plinthSize} />
        <meshStandardMaterial color={cfg.plinthColor} roughness={0.85} />
      </mesh>

      {/* Raycast Floor Plane */}
      <mesh
        position={[0, -0.02, 0]}
        onPointerMove={onGroundPointerMove}
        onPointerLeave={onGroundPointerLeave}
        onClick={onGroundClick}
      >
        <boxGeometry args={cfg.colliderSize} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Imported .GLB Scene */}
      {mapScene && (
        <group
          position={cfg.position}
          scale={[cfg.scale, cfg.scale, cfg.scale]}
        >
          <primitive object={mapScene} />
        </group>
      )}

      {/* Subtle Translucent Tactical Lane + Glowing Curbs (keeps .glb floor texture visible) */}
      {laneSegments.map((seg, idx) => (
        <group
          key={idx}
          position={[seg.cx, laneY, seg.cz]}
          rotation={[0, seg.rotY, 0]}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
            <planeGeometry args={[0.72, seg.len + 0.5]} />
            <meshBasicMaterial
              color="#070d1a"
              transparent
              opacity={0.22}
              depthWrite={false}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
          <mesh
            position={[-0.38, 0.001, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={3}
          >
            <planeGeometry args={[0.045, seg.len + 0.45]} />
            <meshBasicMaterial
              color={cfg.trailColor}
              transparent
              opacity={0.55}
              depthWrite={false}
            />
          </mesh>
          <mesh
            position={[0.38, 0.001, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={3}
          >
            <planeGeometry args={[0.045, seg.len + 0.45]} />
            <meshBasicMaterial
              color={cfg.trailColor}
              transparent
              opacity={0.55}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}

      {/* Animated Flowing Directional Chevrons */}
      <AnimatedPathChevrons
        waypoints={waypoints}
        y={chevronY}
        color={cfg.trailColor}
        spacing={0.88}
        size={1.0}
      />

      {/* Entrance Spawn Portal */}
      <group position={[startWp[0], ringY, startWp[2]]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
          <ringGeometry args={[0.26, 0.39, 24]} />
          <meshBasicMaterial
            color="#d946ef"
            transparent
            opacity={0.86}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh
          position={[0, -0.001, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={2}
        >
          <circleGeometry args={[0.27, 20]} />
          <meshBasicMaterial
            color="#9333ea"
            transparent
            opacity={0.42}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Translucent Defense Goal Ring & 3D Defense Shield */}
      <group position={[endWp[0], ringY, endWp[2]]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
          <ringGeometry args={[0.28, 0.41, 24]} />
          <meshBasicMaterial
            color={beaconColor}
            transparent
            opacity={0.88}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <DefenseShield3D
          position={[0, 0.56, 0]}
          color={beaconColor}
          scale={0.95}
        />
      </group>
    </group>
  );
};

export const TacticalBoardScene: React.FC<TacticalBoardSceneProps> = ({
  stageId,
  isSoftwareGl,
  isTitleMode,
  isPaused,
  speedMultiplier,
  lives,
  maxLives,
  captureCharges,
  recruitMode,
  selectedSlotId,
  selectedTeamUnitId,
  placedTowers,
  ownedUnits,
  synergies,
  enemies,
  projectiles,
  particles,
  customGlbs,
  cameraPresetNonce,
  onSelectTower,
  onPlaceTowerAt,
  onClearSelection,
  onCaptureEnemy,
  onStepSimulation,
  onUpdateSpawnPoint,
}) => {
  const shadowTex = useMemo(() => createContactShadowTexture(), []);
  const [hoverPos, setHoverPos] = useState<{
    x: number;
    z: number;
    valid: boolean;
  } | null>(null);

  const unitToPlace = useMemo(() => {
    if (!selectedTeamUnitId) return null;
    const alreadyPlaced = placedTowers.some(
      (t) => t.unitInstanceId === selectedTeamUnitId,
    );
    if (alreadyPlaced) return null;
    const unit = ownedUnits.find((u) => u.instanceId === selectedTeamUnitId);
    if (!unit) return null;
    return { unit, def: getCharacterDef(unit.characterId) };
  }, [selectedTeamUnitId, placedTowers, ownedUnits]);

  const previewStats = useMemo(() => {
    if (!unitToPlace) return null;
    return computeEffectiveUnitStats(
      unitToPlace.def,
      unitToPlace.unit.starLevel,
      synergies,
      0,
    );
  }, [unitToPlace, synergies]);

  const handleGroundPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (isTitleMode || !unitToPlace) {
      if (hoverPos) setHoverPos(null);
      return;
    }
    e.stopPropagation();
    const x = Number(e.point.x.toFixed(2));
    const z = Number(e.point.z.toFixed(2));
    const check = isValidTowerPlacement(x, z, placedTowers, stageId);
    setHoverPos({ x, z, valid: check.valid });
  };

  const handleGroundPointerLeave = () => {
    if (hoverPos) setHoverPos(null);
  };

  const handleGroundClick = (e: ThreeEvent<MouseEvent>) => {
    if (isTitleMode) return;
    // Prevent orbit-drag releases from accidentally placing towers
    if (e.delta > 6) return;
    e.stopPropagation();
    if (unitToPlace) {
      onPlaceTowerAt(
        Number(e.point.x.toFixed(2)),
        Number(e.point.z.toFixed(2)),
      );
      setHoverPos(null);
    } else if (selectedSlotId) {
      onClearSelection();
    }
  };

  const envVariant =
    stageId === 'firered-room'
      ? 'room'
      : stageId === 'firered-lorelei'
        ? 'ice'
        : stageId === 'firered-pokecenter'
          ? 'pokecenter'
          : 'meadow';

  const spotY =
    stageId === 'firered-lorelei'
      ? 0.095
      : stageId === 'bloons-meadow'
        ? 0.07
        : 0.025;

  const isNarrowTouch = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= 640 || navigator.maxTouchPoints > 0;
  }, []);

  const sharedProjGeo = useMemo(() => new THREE.SphereGeometry(0.1, 8, 8), []);
  const sharedParticleGeo = useMemo(
    () => new THREE.OctahedronGeometry(0.18, 0),
    [],
  );

  useEffect(() => {
    return () => {
      sharedProjGeo.dispose();
      sharedParticleGeo.dispose();
    };
  }, [sharedProjGeo, sharedParticleGeo]);

  return (
    <div
      className="relative w-full h-full select-none"
      data-testid="tactical-3d-viewport"
    >
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : isNarrowTouch ? [1, 1.5] : [1, 2]}
        frameloop={isSoftwareGl ? 'demand' : 'always'}
        camera={{ position: [0, 10.6, 10.2], fov: 44, near: 0.1, far: 80 }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        }}
      >
        <SceneEnvironment
          isSoftwareGl={isSoftwareGl}
          isAnimating={!isPaused}
          isLowPerfShadow={isNarrowTouch}
          variant={envVariant}
        />

        <CameraRig
          stageId={stageId}
          isTitleMode={isTitleMode}
          cameraPresetNonce={cameraPresetNonce}
          isSoftwareGl={isSoftwareGl}
        />

        <SimulationDriver
          active={!isTitleMode && !isPaused}
          speedMultiplier={speedMultiplier}
          onStepSimulation={onStepSimulation}
        />

        {(() => {
          const activeGlbUrl =
            customGlbs[stageId]?.objectUrl ?? STAGES[stageId]?.defaultGlbUrl;
          if (activeGlbUrl) {
            return (
              <GlbStageBoard
                stageId={stageId}
                mapGlbUrl={activeGlbUrl}
                livesRatio={lives / Math.max(1, maxLives)}
                onGroundPointerMove={handleGroundPointerMove}
                onGroundPointerLeave={handleGroundPointerLeave}
                onGroundClick={handleGroundClick}
              />
            );
          }
          return (
            <MeadowDioramaBoard
              stage={STAGES[stageId]}
              livesRatio={lives / Math.max(1, maxLives)}
              onGroundPointerMove={handleGroundPointerMove}
              onGroundPointerLeave={handleGroundPointerLeave}
              onGroundClick={handleGroundClick}
            />
          );
        })()}

        {/* Free-Form Placement Range & Minimalist Footprint Ring on Hover */}
        {!isTitleMode && unitToPlace && previewStats && hoverPos && (
          <group position={[hoverPos.x, spotY + 0.01, hoverPos.z]}>
            <GradientRangeCircle
              radius={previewStats.range}
              color={hoverPos.valid ? '#38bdf8' : '#ef4444'}
              opacityScale={0.95}
            />
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.006, 0]}
              renderOrder={4}
            >
              <ringGeometry args={[0.41, 0.46, 32]} />
              <meshBasicMaterial
                color={hoverPos.valid ? '#4ade80' : '#ef4444'}
                transparent
                opacity={0.88}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        )}

        {/* Placed Pokémon Towers */}
        {placedTowers.map((tower) => {
          const unit = ownedUnits.find(
            (u) => u.instanceId === tower.unitInstanceId,
          );
          const def = getCharacterDef(tower.characterId);
          if (!unit) return null;

          const isSelected = selectedSlotId === tower.slotId;
          const auraBonus = computeSupportAuraForSlot(
            tower.slotId,
            placedTowers,
            ownedUnits,
          );
          const effectiveStats = computeEffectiveUnitStats(
            def,
            unit.starLevel,
            synergies,
            auraBonus,
          );

          const ringColor = isSelected
            ? '#38bdf8'
            : FACTION_META[def.faction].color;

          const baseOverlayY =
            stageId === 'firered-lorelei'
              ? Math.max(0.008, 0.092 - tower.y)
              : 0.008;

          return (
            <group
              key={tower.slotId}
              position={[tower.x, tower.y, tower.z]}
              onClick={(e) => {
                if (e.delta > 6) return;
                e.stopPropagation();
                onSelectTower(tower.slotId);
              }}
            >
              {/* Minimalist Translucent Glowing Base Ring */}
              <mesh
                position={[0, baseOverlayY, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                renderOrder={3}
              >
                <ringGeometry args={[0.41, 0.45, 32]} />
                <meshBasicMaterial
                  color={ringColor}
                  transparent
                  opacity={isSelected ? 0.9 : 0.56}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>

              {/* Soft Contact Shadow */}
              <mesh
                position={[0, baseOverlayY + 0.004, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                renderOrder={3}
              >
                <planeGeometry args={[1.05, 1.05]} />
                <meshBasicMaterial
                  map={shadowTex}
                  transparent
                  depthWrite={false}
                  opacity={0.44}
                />
              </mesh>

              {/* Thin Soft-Gradient Range Circle when Selected */}
              {isSelected && (
                <group position={[0, baseOverlayY + 0.008, 0]}>
                  <GradientRangeCircle
                    radius={effectiveStats.range}
                    color={CLASS_META[def.unitClass].color}
                    opacityScale={0.95}
                  />
                </group>
              )}

              {/* Clickable Hitbox Volume for Easy Tap Selection */}
              <mesh position={[0, 0.52, 0]}>
                <cylinderGeometry args={[0.52, 0.52, 1.05, 12]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>

              <group rotation={[0, tower.facingYaw, 0]}>
                <UnitModel3D
                  archetype={def.archetype}
                  primaryColor={def.primaryColor}
                  accentColor={def.accentColor}
                  animState={tower.animState}
                  animNonce={tower.animNonce}
                  attackSpeed={effectiveStats.attackSpeed}
                  customGlb={customGlbs[def.id]}
                  starLevel={unit.starLevel}
                  onSpawnPointUpdate={(pos) =>
                    onUpdateSpawnPoint(tower.slotId, pos)
                  }
                />
              </group>

              <Html
                position={[0, 1.44, 0]}
                center
                distanceFactor={10}
                zIndexRange={[1, 5]}
                style={{ pointerEvents: 'none' }}
              >
                <div className="flex flex-col items-center gap-0.5 select-none">
                  <span className="text-[10px] font-bold tracking-tight text-amber-300 hud-text-stroke whitespace-nowrap">
                    {'★'.repeat(unit.starLevel)}
                  </span>
                  <div className="w-9 h-1 rounded-full bg-slate-950/90 overflow-hidden border border-white/25">
                    <div
                      className="h-full bg-cyan-400"
                      style={{
                        width: `${Math.min(
                          100,
                          (tower.energy / def.maxEnergy) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </Html>
            </group>
          );
        })}

        {/* Active Enemies on Path */}
        {enemies.map((enemy) => {
          const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
          const capturable = canCaptureEnemy(enemy, captureCharges);

          return (
            <group
              key={enemy.id}
              position={[enemy.x, enemy.y, enemy.z]}
              onClick={(e) => {
                if (capturable || recruitMode) {
                  e.stopPropagation();
                  onCaptureEnemy(enemy.id);
                }
              }}
            >
              <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[0.95 * enemy.scale, 0.95 * enemy.scale]} />
                <meshBasicMaterial
                  map={shadowTex}
                  transparent
                  depthWrite={false}
                  opacity={0.45}
                />
              </mesh>

              {capturable && (
                <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.52, 0.66, 20]} />
                  <meshStandardMaterial
                    color="#facc15"
                    emissive="#eab308"
                    emissiveIntensity={1.4}
                  />
                </mesh>
              )}

              <group rotation={[0, enemy.yaw, 0]}>
                <UnitModel3D
                  archetype={enemy.archetype}
                  primaryColor={
                    enemy.slowTimer > 0
                      ? '#22d3ee'
                      : enemy.poisonTimer > 0
                        ? '#4ade80'
                        : enemy.primaryColor
                  }
                  accentColor={enemy.accentColor}
                  animState={enemy.fainting ? 'Faint' : 'Walk'}
                  customGlb={customGlbs[enemy.characterDefId]}
                  scale={enemy.scale}
                  hitFlash={enemy.hitFlashTimer > 0}
                />
              </group>

              {!enemy.fainting && (
                <Html
                  position={[0, 1.32 * enemy.scale, 0]}
                  center
                  distanceFactor={10}
                  zIndexRange={[1, 5]}
                  style={{ pointerEvents: capturable ? 'auto' : 'none' }}
                >
                  <div className="flex flex-col items-center gap-0.5">
                    {capturable && (
                      <button
                        type="button"
                        onClick={() => onCaptureEnemy(enemy.id)}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold whitespace-nowrap shadow ${
                          recruitMode
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-amber-500/95 text-slate-950'
                        }`}
                      >
                        Capturar!
                      </button>
                    )}
                    <div className="w-11 h-1.5 rounded-full bg-slate-950/90 border border-white/30 overflow-hidden">
                      <div
                        className={`h-full ${
                          hpRatio <= 0.25 ? 'bg-amber-400' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.round(hpRatio * 100)}%` }}
                      />
                    </div>
                  </div>
                </Html>
              )}
            </group>
          );
        })}

        {/* Active Projectiles (Shared Geometry for Mobile Perf) */}
        {projectiles.map((proj) => (
          <mesh
            key={proj.id}
            geometry={sharedProjGeo}
            position={[proj.x, proj.y, proj.z]}
            scale={proj.isSpecial ? 1.55 : 1}
          >
            <meshBasicMaterial color={proj.color} />
          </mesh>
        ))}

        {/* Impact / Elemental / Evolve Particles (Shared Geometry for Mobile Perf) */}
        {particles.map((p) => {
          const progress = Math.min(1, p.age / p.duration);
          const s = p.scale * (0.5 + progress * 1.4);
          return (
            <mesh
              key={p.id}
              geometry={sharedParticleGeo}
              position={[p.x, p.y + progress * 0.45, p.z]}
              scale={[s, s, s]}
            >
              <meshBasicMaterial
                color={p.color}
                transparent
                depthWrite={false}
                opacity={1 - progress}
              />
            </mesh>
          );
        })}
      </Canvas>
    </div>
  );
};
