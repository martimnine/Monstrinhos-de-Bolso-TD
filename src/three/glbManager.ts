import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { AnimationClipName, GlbCustomAsset } from '../types/game';
import { buildProceduralModel } from './proceduralModels';

const EXPECTED_CLIPS: AnimationClipName[] = [
  'Idle',
  'Walk',
  'Run',
  'Attack_Basic',
  'Attack_Special',
  'Evolve_Up',
  'Faint',
];

export interface ParsedGlbResult {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  spawnPointLocal: [number, number, number];
  hasSpawnPoint: boolean;
  normalizedScale: number;
  detectedClips: GlbCustomAsset['detectedClips'];
}

const parsedCache = new Map<string, ParsedGlbResult>();

export function normalizeGlbScene(rawScene: THREE.Group): {
  wrapper: THREE.Group;
  spawnPoint: THREE.Object3D;
  hasSpawnPoint: boolean;
  normalizedScale: number;
} {
  rawScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rawScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const targetHeight = 1.08;
  const scaleFactor = targetHeight / maxDim;

  const wrapper = new THREE.Group();
  wrapper.name = 'NormalizedGlbRoot';

  rawScene.scale.multiplyScalar(scaleFactor);
  rawScene.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(rawScene);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  // Align base in Y = 0 and center X/Z
  rawScene.position.x -= scaledCenter.x;
  rawScene.position.z -= scaledCenter.z;
  rawScene.position.y -= scaledBox.min.y;

  rawScene.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.visible = true;
      child.frustumCulled = false;
    }
  });

  wrapper.add(rawScene);
  wrapper.updateMatrixWorld(true);

  // Locate SpawnPoint node/bone
  let foundSpawn: THREE.Object3D | undefined;
  rawScene.traverse((obj) => {
    if (foundSpawn) return;
    if (obj.name === 'SpawnPoint') {
      foundSpawn = obj;
    }
  });
  if (!foundSpawn) {
    rawScene.traverse((obj) => {
      if (foundSpawn) return;
      if (obj.name.toLowerCase() === 'spawnpoint') {
        foundSpawn = obj;
      }
    });
  }

  let hasSpawnPoint = false;
  let spawnPoint: THREE.Object3D;

  if (foundSpawn) {
    hasSpawnPoint = true;
    spawnPoint = foundSpawn;
  } else {
    // Fallback SpawnPoint in front (+Z) at mid-upper height
    const finalBox = new THREE.Box3().setFromObject(wrapper);
    const finalSize = new THREE.Vector3();
    finalBox.getSize(finalSize);
    spawnPoint = new THREE.Object3D();
    spawnPoint.name = 'SpawnPoint_Fallback';
    spawnPoint.position.set(0, finalSize.y * 0.58, finalSize.z * 0.45);
    wrapper.add(spawnPoint);
  }

  return {
    wrapper,
    spawnPoint,
    hasSpawnPoint,
    normalizedScale: Number(scaleFactor.toFixed(3)),
  };
}

function smartCloneScene(root: THREE.Group): THREE.Group {
  let hasSkinned = false;
  root.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      hasSkinned = true;
    }
  });
  if (hasSkinned) {
    return cloneSkinned(root) as THREE.Group;
  }
  return root.clone(true);
}

export function matchClipRole(name: string): AnimationClipName | null {
  for (const exact of EXPECTED_CLIPS) {
    if (name === exact) return exact;
  }
  const lower = name.toLowerCase();
  for (const exact of EXPECTED_CLIPS) {
    if (lower === exact.toLowerCase()) return exact;
  }
  return null;
}

export async function parseGlbArrayBuffer(
  buffer: ArrayBuffer,
  cacheKey?: string,
): Promise<ParsedGlbResult> {
  if (cacheKey && parsedCache.has(cacheKey)) {
    const cached = parsedCache.get(cacheKey)!;
    const cloned = smartCloneScene(cached.scene);
    return {
      ...cached,
      scene: cloned,
    };
  }

  const loader = new GLTFLoader();
  const gltf = await new Promise<{
    scene: THREE.Group;
    animations: THREE.AnimationClip[];
  }>((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (res) => resolve({ scene: res.scene, animations: res.animations }),
      (err) => reject(err),
    );
  });

  const { wrapper, spawnPoint, hasSpawnPoint, normalizedScale } =
    normalizeGlbScene(gltf.scene);

  wrapper.updateMatrixWorld(true);
  const worldPos = new THREE.Vector3();
  spawnPoint.getWorldPosition(worldPos);

  const detectedClips = gltf.animations.map((clip) => ({
    name: clip.name,
    duration: Number(clip.duration.toFixed(2)),
    mappedRole: matchClipRole(clip.name),
  }));

  const result: ParsedGlbResult = {
    scene: wrapper,
    animations: gltf.animations,
    spawnPointLocal: [
      Number(worldPos.x.toFixed(2)),
      Number(worldPos.y.toFixed(2)),
      Number(worldPos.z.toFixed(2)),
    ],
    hasSpawnPoint,
    normalizedScale,
    detectedClips,
  };

  if (cacheKey) {
    parsedCache.set(cacheKey, {
      ...result,
      scene: smartCloneScene(wrapper),
    });
  }

  return result;
}

export function cloneParsedGlbScene(
  result: ParsedGlbResult,
): { scene: THREE.Group; spawnPoint: THREE.Object3D | null } {
  const scene = smartCloneScene(result.scene);
  scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.visible = true;
      obj.frustumCulled = false;
    }
  });
  let spawnPoint: THREE.Object3D | null = null;
  scene.traverse((obj) => {
    if (
      !spawnPoint &&
      (obj.name === 'SpawnPoint' ||
        obj.name === 'SpawnPoint_Fallback' ||
        obj.name.toLowerCase() === 'spawnpoint')
    ) {
      spawnPoint = obj;
    }
  });
  return { scene, spawnPoint };
}

export async function loadMapGlbFromUrl(url: string): Promise<THREE.Group> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const scene = gltf.scene;

  scene.traverse((obj) => {
    const lowerName = obj.name.toLowerCase();
    if (lowerName === 'title' || lowerName.startsWith('title_')) {
      obj.visible = false;
      return;
    }
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      let ancestor: THREE.Object3D | null = obj;
      let isWater = false;
      let isIcePillar = false;
      let isOutline = false;
      while (ancestor) {
        const an = ancestor.name.toLowerCase();
        if (an.includes('water')) isWater = true;
        if (an.includes('outline')) isOutline = true;
        if (an.includes('ice_pillar') && !an.includes('outline')) {
          isIcePillar = true;
        }
        ancestor = ancestor.parent;
      }

      if (isWater) {
        mesh.renderOrder = 1;
      } else if (isIcePillar) {
        mesh.renderOrder = 2;
      }

      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      const nextMats = mats.map((mat) => {
        if (!mat) return mat;
        const m = mat.clone();
        // Inverted-hull toon outline meshes require FrontSide culling so front faces stay hidden
        m.side = isOutline ? THREE.FrontSide : THREE.DoubleSide;
        if (m.transparent) {
          if (isWater) {
            m.depthWrite = false;
          } else if (isIcePillar) {
            m.transparent = true;
            m.depthWrite = true;
          } else {
            m.transparent = false;
            m.alphaTest = 0.1;
            m.depthWrite = true;
          }
        }
        m.needsUpdate = true;
        return m;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    }
  });

  scene.updateMatrixWorld(true);
  return scene;
}

/**
 * Loads the real Bulbasaur Tower Defense .GLB bundled in /public/models/bulbasaur_tower_defense.glb,
 * falling back to an in-memory procedural .GLB if unavailable.
 */
export async function generateSampleBulbasaurGlb(): Promise<ArrayBuffer> {
  try {
    const res = await fetch('/models/bulbasaur_tower_defense.glb');
    if (res.ok) {
      return await res.arrayBuffer();
    }
  } catch {
    // Fallback to procedural GLB export below
  }

  const rig = buildProceduralModel('quadruped_flora', '#4ade80', '#15803d');
  const exportRoot = rig.root;
  exportRoot.name = 'Bulbasaur_TowerDefense';

  const body = rig.body;
  const bulb = rig.bulbOrBack;
  const head = rig.head;

  const idleClip = new THREE.AnimationClip('Idle', 1.6, [
    new THREE.VectorKeyframeTrack(
      `${body.name}.position`,
      [0, 0.8, 1.6],
      [0, 0, 0, 0, 0.03, 0, 0, 0, 0],
    ),
    ...(bulb
      ? [
          new THREE.VectorKeyframeTrack(
            `${bulb.name || (bulb.name = 'BulbGroup')}.scale`,
            [0, 0.8, 1.6],
            [1, 1, 1, 1.06, 0.96, 1.06, 1, 1, 1],
          ),
        ]
      : []),
  ]);

  const walkClip = new THREE.AnimationClip('Walk', 0.8, [
    new THREE.VectorKeyframeTrack(
      `${body.name}.position`,
      [0, 0.2, 0.4, 0.6, 0.8],
      [0, 0, 0, 0, 0.06, 0, 0, 0, 0, 0, 0.06, 0, 0, 0, 0],
    ),
  ]);

  const attackBasicClip = new THREE.AnimationClip('Attack_Basic', 0.45, [
    new THREE.VectorKeyframeTrack(
      `${body.name}.position`,
      [0, 0.15, 0.45],
      [0, 0, 0, 0, 0.04, 0.16, 0, 0, 0],
    ),
    ...(head
      ? [
          new THREE.VectorKeyframeTrack(
            `${(head.name = 'HeadGroup')}.position`,
            [0, 0.15, 0.45],
            [0, 0.4, 0.32, 0, 0.44, 0.42, 0, 0.4, 0.32],
          ),
        ]
      : []),
  ]);

  const attackSpecialClip = new THREE.AnimationClip('Attack_Special', 0.8, [
    new THREE.VectorKeyframeTrack(
      `${body.name}.position`,
      [0, 0.3, 0.8],
      [0, 0, 0, 0, 0.18, 0, 0, 0, 0],
    ),
    ...(bulb
      ? [
          new THREE.VectorKeyframeTrack(
            `${bulb.name}.scale`,
            [0, 0.35, 0.8],
            [1, 1, 1, 1.35, 1.35, 1.35, 1, 1, 1],
          ),
        ]
      : []),
  ]);

  const evolveUpClip = new THREE.AnimationClip('Evolve_Up', 1.1, [
    new THREE.VectorKeyframeTrack(
      `${body.name}.position`,
      [0, 0.55, 1.1],
      [0, 0, 0, 0, 0.42, 0, 0, 0, 0],
    ),
    new THREE.VectorKeyframeTrack(
      `${body.name}.scale`,
      [0, 0.55, 1.1],
      [1, 1, 1, 1.25, 1.25, 1.25, 1, 1, 1],
    ),
  ]);

  const faintClip = new THREE.AnimationClip('Faint', 0.6, [
    new THREE.VectorKeyframeTrack(
      `${body.name}.position`,
      [0, 0.6],
      [0, 0, 0, 0, -0.18, 0],
    ),
    new THREE.VectorKeyframeTrack(
      `${body.name}.scale`,
      [0, 0.6],
      [1, 1, 1, 0.3, 0.15, 0.3],
    ),
  ]);

  const exporter = new GLTFExporter();
  return new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      exportRoot,
      (res) => {
        if (res instanceof ArrayBuffer) {
          resolve(res);
        } else {
          const json = JSON.stringify(res);
          resolve(new TextEncoder().encode(json).buffer);
        }
      },
      (err) => reject(err),
      {
        binary: true,
        animations: [
          idleClip,
          walkClip,
          attackBasicClip,
          attackSpecialClip,
          evolveUpClip,
          faintClip,
        ],
      },
    );
  });
}
