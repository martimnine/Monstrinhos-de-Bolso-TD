import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type {
  GlbCustomAsset,
  ModelArchetype,
  UnitAnimState,
} from '../../types/game';
import {
  applyProceduralAnimation,
  buildProceduralModel,
} from '../../three/proceduralModels';
import {
  cloneParsedGlbScene,
  matchClipRole,
  parseGlbArrayBuffer,
  type ParsedGlbResult,
} from '../../three/glbManager';

interface UnitModel3DProps {
  archetype: ModelArchetype;
  primaryColor: string;
  accentColor: string;
  animState: UnitAnimState;
  animNonce?: number;
  attackSpeed?: number;
  customGlb?: GlbCustomAsset;
  scale?: number;
  starLevel?: 1 | 2 | 3;
  showSpawnGizmo?: boolean;
  hitFlash?: boolean;
  onSpawnPointUpdate?: (worldPos: [number, number, number]) => void;
  forcedClipName?: string | null;
}

const _worldVec = new THREE.Vector3();

export const UnitModel3D: React.FC<UnitModel3DProps> = ({
  archetype,
  primaryColor,
  accentColor,
  animState,
  animNonce = 0,
  attackSpeed = 1,
  customGlb,
  scale = 1,
  starLevel = 1,
  showSpawnGizmo = false,
  hitFlash = false,
  onSpawnPointUpdate,
  forcedClipName = null,
}) => {
  const { invalidate } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const gizmoRef = useRef<THREE.Mesh>(null);

  const [loadedGlbScene, setLoadedGlbScene] = useState<THREE.Group | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Map<string, THREE.AnimationAction>>(new Map());
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const spawnNodeRef = useRef<THREE.Object3D | null>(null);

  const pulseRef = useRef(0);
  const lastNonceRef = useRef(animNonce);
  const lastStateRef = useRef<UnitAnimState>(animState);

  const proceduralRig = useMemo(() => {
    return buildProceduralModel(archetype, primaryColor, accentColor);
  }, [archetype, primaryColor, accentColor]);

  // Dispose procedural rig on change
  useEffect(() => {
    return () => {
      proceduralRig.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    };
  }, [proceduralRig]);

  // Load and bind custom .GLB scene + AnimationMixer when customGlb changes
  useEffect(() => {
    let cancelled = false;

    mixerRef.current?.stopAllAction();
    mixerRef.current = null;
    actionsRef.current.clear();
    activeActionRef.current = null;

    if (!customGlb) {
      setLoadedGlbScene(null);
      spawnNodeRef.current = proceduralRig.spawnPoint;
      invalidate();
      return;
    }

    parseGlbArrayBuffer(customGlb.buffer, customGlb.objectUrl)
      .then((parsed: ParsedGlbResult) => {
        if (cancelled) return;
        const { scene, spawnPoint } = cloneParsedGlbScene(parsed);
        spawnNodeRef.current = spawnPoint;

        const mixer = new THREE.AnimationMixer(scene);
        mixerRef.current = mixer;

        for (const clip of parsed.animations) {
          const action = mixer.clipAction(clip);
          actionsRef.current.set(clip.name, action);
          const role = matchClipRole(clip.name);
          if (role) {
            actionsRef.current.set(`role:${role}`, action);
          }
        }

        const initialAction =
          actionsRef.current.get(`role:${animState}`) ??
          (animState === 'Walk' ? actionsRef.current.get('role:Run') : undefined) ??
          actionsRef.current.get('role:Idle') ??
          actionsRef.current.values().next().value;

        if (initialAction) {
          initialAction.reset().play();
          activeActionRef.current = initialAction;
        }

        setLoadedGlbScene(scene);
        invalidate();
      })
      .catch(() => {
        if (cancelled) return;
        setLoadedGlbScene(null);
        spawnNodeRef.current = proceduralRig.spawnPoint;
        invalidate();
      });

    return () => {
      cancelled = true;
    };
  }, [customGlb, proceduralRig, invalidate]);

  // Trigger animation transitions for GLB mixer and procedural pulse
  useEffect(() => {
    const stateChanged = lastStateRef.current !== animState;
    const nonceChanged = lastNonceRef.current !== animNonce;
    lastStateRef.current = animState;
    lastNonceRef.current = animNonce;

    if (
      animState === 'Attack_Basic' ||
      animState === 'Attack_Special' ||
      animState === 'Evolve_Up' ||
      animState === 'Faint'
    ) {
      if (stateChanged || nonceChanged) {
        pulseRef.current = 1.0;
      }
    }

    const mixer = mixerRef.current;
    if (!mixer) return;

    const pickAction = (
      roleOrName: string,
    ): THREE.AnimationAction | undefined => {
      if (forcedClipName && actionsRef.current.has(forcedClipName)) {
        return actionsRef.current.get(forcedClipName);
      }
      const exact = actionsRef.current.get(`role:${roleOrName}`);
      if (exact) return exact;
      if (roleOrName === 'Walk') {
        return actionsRef.current.get('role:Run');
      }
      return actionsRef.current.get(roleOrName);
    };

    const nextAction = pickAction(forcedClipName ?? animState);
    if (!nextAction) return;

    const isOneShot =
      !forcedClipName &&
      (animState === 'Attack_Basic' ||
        animState === 'Attack_Special' ||
        animState === 'Evolve_Up' ||
        animState === 'Faint');

    if (isOneShot) {
      nextAction.setLoop(THREE.LoopOnce, 1);
      nextAction.clampWhenFinished = animState === 'Faint';
      if (animState === 'Attack_Basic') {
        const clipDur = Math.max(0.25, nextAction.getClip().duration);
        const targetDur = Math.max(0.22, 0.7 / Math.max(0.4, attackSpeed));
        nextAction.timeScale = clipDur / targetDur;
      } else {
        nextAction.timeScale = 1;
      }
      if (activeActionRef.current && activeActionRef.current !== nextAction) {
        activeActionRef.current.fadeOut(0.12);
      }
      nextAction.reset().fadeIn(0.08).play();
      activeActionRef.current = nextAction;
    } else if (activeActionRef.current !== nextAction || nonceChanged) {
      nextAction.setLoop(THREE.LoopRepeat, Infinity);
      nextAction.clampWhenFinished = false;
      nextAction.timeScale = 1;
      if (activeActionRef.current && activeActionRef.current !== nextAction) {
        activeActionRef.current.crossFadeTo(nextAction, 0.16, true);
      }
      nextAction.reset().play();
      activeActionRef.current = nextAction;
    }
    invalidate();
  }, [animState, animNonce, attackSpeed, forcedClipName, loadedGlbScene, invalidate]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    if (pulseRef.current > 0) {
      const decayRate =
        animState === 'Attack_Basic'
          ? Math.max(1.8, attackSpeed * 2.1)
          : animState === 'Faint'
            ? 1.6
            : 1.3;
      pulseRef.current = Math.max(0, pulseRef.current - dt * decayRate);
    }

    if (customGlb && loadedGlbScene && mixerRef.current) {
      mixerRef.current.update(dt);
    } else {
      const activeVisualState: UnitAnimState =
        forcedClipName === 'Walk' || forcedClipName === 'Run'
          ? 'Walk'
          : forcedClipName === 'Attack_Basic'
            ? 'Attack_Basic'
            : forcedClipName === 'Attack_Special'
              ? 'Attack_Special'
              : forcedClipName === 'Evolve_Up'
                ? 'Evolve_Up'
                : forcedClipName === 'Faint'
                  ? 'Faint'
                  : forcedClipName === 'Idle'
                    ? 'Idle'
                    : pulseRef.current > 0 &&
                        (animState === 'Attack_Basic' ||
                          animState === 'Attack_Special' ||
                          animState === 'Evolve_Up')
                      ? animState
                      : animState === 'Faint'
                        ? 'Faint'
                        : animState === 'Walk'
                          ? 'Walk'
                          : 'Idle';

      applyProceduralAnimation(
        proceduralRig,
        activeVisualState,
        t,
        pulseRef.current,
        attackSpeed,
      );

      proceduralRig.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.material instanceof THREE.MeshStandardMaterial) {
          if (hitFlash) {
            mesh.material.emissive.setHex(0xffffff);
            mesh.material.emissiveIntensity = 0.65;
          } else if (
            mesh.material.emissiveIntensity > 0.45 &&
            mesh.material.emissive.getHex() === 0xffffff
          ) {
            mesh.material.emissive.setHex(0x000000);
            mesh.material.emissiveIntensity = 0;
          }
        }
      });
    }

    const sp = spawnNodeRef.current ?? proceduralRig.spawnPoint;
    if (sp && (onSpawnPointUpdate || (showSpawnGizmo && gizmoRef.current))) {
      sp.getWorldPosition(_worldVec);
      if (onSpawnPointUpdate) {
        onSpawnPointUpdate([_worldVec.x, _worldVec.y, _worldVec.z]);
      }
      if (showSpawnGizmo && gizmoRef.current && groupRef.current) {
        groupRef.current.worldToLocal(_worldVec);
        gizmoRef.current.position.copy(_worldVec);
      }
    }
  });

  const starScale = scale * (starLevel === 1 ? 1 : starLevel === 2 ? 1.1 : 1.22);

  return (
    <group ref={groupRef} scale={[starScale, starScale, starScale]}>
      {customGlb && loadedGlbScene ? (
        <primitive object={loadedGlbScene} />
      ) : (
        <primitive object={proceduralRig.root} />
      )}

      {showSpawnGizmo && (
        <mesh ref={gizmoRef}>
          <sphereGeometry args={[0.075, 12, 12]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#22d3ee"
            emissiveIntensity={1.6}
            roughness={0.2}
          />
        </mesh>
      )}
    </group>
  );
};
