import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type {
  CharacterDef,
  GlbCustomAsset,
  UnitAnimState,
} from '../../types/game';
import { SceneEnvironment } from './SceneEnvironment';
import { UnitModel3D } from './UnitModel3D';

interface GlbStudioPreviewProps {
  isSoftwareGl: boolean;
  character: CharacterDef;
  customGlb?: GlbCustomAsset;
  previewAnimState: UnitAnimState;
  forcedClipName: string | null;
  animNonce: number;
}

export const GlbStudioPreview: React.FC<GlbStudioPreviewProps> = ({
  isSoftwareGl,
  character,
  customGlb,
  previewAnimState,
  forcedClipName,
  animNonce,
}) => {
  return (
    <div
      className="relative w-full h-full rounded-2xl overflow-hidden border border-white/15 bg-[#08101d]"
      data-testid="glb-studio-canvas"
    >
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        frameloop={isSoftwareGl ? 'demand' : 'always'}
        camera={{ position: [2.1, 1.55, 2.35], fov: 38 }}
        gl={{ antialias: !isSoftwareGl, powerPreference: 'high-performance' }}
      >
        <SceneEnvironment isSoftwareGl={isSoftwareGl} isAnimating={true} />

        {/* Y = 0 Calibration Turntable */}
        <mesh position={[0, -0.05, 0]} receiveShadow>
          <cylinderGeometry args={[1.25, 1.35, 0.1, 32]} />
          <meshStandardMaterial
            color="#162033"
            roughness={0.4}
            metalness={0.55}
          />
        </mesh>
        <gridHelper args={[3.2, 12, '#38bdf8', '#1e293b']} position={[0, 0.002, 0]} />

        {/* +Z Forward Direction Arrow on Floor */}
        <mesh position={[0, 0.015, 0.95]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.1, 0.24, 6]} />
          <meshStandardMaterial
            color="#34d399"
            emissive="#10b981"
            emissiveIntensity={0.9}
          />
        </mesh>

        <UnitModel3D
          archetype={character.archetype}
          primaryColor={character.primaryColor}
          accentColor={character.accentColor}
          animState={previewAnimState}
          forcedClipName={forcedClipName}
          animNonce={animNonce}
          customGlb={customGlb}
          showSpawnGizmo={true}
          scale={1.15}
        />

        <OrbitControls
          makeDefault
          enablePan={false}
          enableDamping={!isSoftwareGl}
          minDistance={1.5}
          maxDistance={4.8}
          target={[0, 0.52, 0]}
        />
      </Canvas>

      <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-2 text-[11px] font-mono-num text-slate-300 bg-slate-950/80 px-2.5 py-1 rounded-lg border border-white/10">
        <span>Y = 0</span>
        <span aria-hidden="true">·</span>
        <span className="text-emerald-300">+Z Frente</span>
        <span aria-hidden="true">·</span>
        <span className="text-cyan-300">SpawnPoint</span>
      </div>
    </div>
  );
};
