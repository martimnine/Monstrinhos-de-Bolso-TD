import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface SceneEnvironmentProps {
  isSoftwareGl: boolean;
  isAnimating?: boolean;
  isLowPerfShadow?: boolean;
  variant?: 'meadow' | 'room' | 'ice' | 'pokecenter' | 'studio';
}

export const SceneEnvironment: React.FC<SceneEnvironmentProps> = ({
  isSoftwareGl,
  isAnimating = true,
  isLowPerfShadow = false,
  variant = 'studio',
}) => {
  const { gl, scene, invalidate } = useThree();
  const shadowSize = isLowPerfShadow ? 512 : 1024;

  // Studio RoomEnvironment PMREM + ACESFilmic tone mapping
  useEffect(() => {
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure =
      variant === 'meadow'
        ? 1.0
        : variant === 'room' || variant === 'pokecenter'
          ? 1.02
          : variant === 'ice'
            ? 1.02
            : 1.06;

    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    const rt = pmrem.fromScene(env, 0.04);
    scene.environment = rt.texture;
    env.dispose();
    pmrem.dispose();

    return () => {
      rt.dispose();
      scene.environment = null;
    };
  }, [gl, scene, variant]);

  // Software-WebGL paced loop using WebGL2 fenceSync (afterDraw pattern)
  useEffect(() => {
    if (!isSoftwareGl || !isAnimating) return;

    let cancelled = false;
    let timerId = 0;

    const scheduleNext = () => {
      if (cancelled) return;
      const ctx = gl.getContext() as WebGL2RenderingContext;
      const sync =
        typeof ctx.fenceSync === 'function'
          ? ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0)
          : null;
      ctx.flush();

      const poll = () => {
        if (cancelled) {
          if (sync) ctx.deleteSync(sync);
          return;
        }
        if (sync) {
          const status = ctx.getSyncParameter(sync, ctx.SYNC_STATUS);
          if (status === ctx.UNSIGNALED) {
            timerId = window.setTimeout(poll, 8);
            return;
          }
          ctx.deleteSync(sync);
        }
        timerId = window.setTimeout(() => {
          if (!cancelled) {
            invalidate();
            scheduleNext();
          }
        }, 90);
      };

      timerId = window.setTimeout(poll, 10);
    };

    invalidate();
    scheduleNext();

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [gl, invalidate, isSoftwareGl, isAnimating]);

  if (variant === 'meadow') {
    return (
      <>
        <color attach="background" args={['#5bb4f5']} />
        <fog attach="fog" args={['#7cc8fa', 19, 42]} />

        <hemisphereLight args={['#e0f2fe', '#22c55e', 0.95]} />
        <directionalLight
          position={[8, 14, 7]}
          intensity={1.72}
          color="#fff7d6"
          castShadow={!isSoftwareGl}
          shadow-mapSize-width={shadowSize}
          shadow-mapSize-height={shadowSize}
          shadow-camera-near={1}
          shadow-camera-far={30}
          shadow-camera-left={-9.5}
          shadow-camera-right={9.5}
          shadow-camera-top={9.5}
          shadow-camera-bottom={-9.5}
          shadow-bias={-0.0005}
        />
        <directionalLight
          position={[-8, 6, -6]}
          intensity={0.55}
          color="#bae6fd"
        />
      </>
    );
  }

  if (variant === 'ice') {
    return (
      <>
        <color attach="background" args={['#0e2038']} />
        <fog attach="fog" args={['#0e2038', 22, 46]} />

        <hemisphereLight args={['#e0f2fe', '#1e3a5f', 1.0]} />
        <directionalLight
          position={[6, 13, 8]}
          intensity={1.65}
          color="#f0f9ff"
          castShadow={!isSoftwareGl}
          shadow-mapSize-width={shadowSize}
          shadow-mapSize-height={shadowSize}
          shadow-camera-near={1}
          shadow-camera-far={30}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={9}
          shadow-camera-bottom={-9}
          shadow-bias={-0.0005}
        />
        <directionalLight
          position={[-7, 7, -5]}
          intensity={0.7}
          color="#7dd3fc"
        />
      </>
    );
  }

  if (variant === 'pokecenter') {
    return (
      <>
        <color attach="background" args={['#26192a']} />
        <fog attach="fog" args={['#26192a', 22, 46]} />

        <hemisphereLight args={['#fff1f2', '#3f2e47', 1.0]} />
        <directionalLight
          position={[6, 13, 8]}
          intensity={1.65}
          color="#fff7ed"
          castShadow={!isSoftwareGl}
          shadow-mapSize-width={shadowSize}
          shadow-mapSize-height={shadowSize}
          shadow-camera-near={1}
          shadow-camera-far={30}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={9}
          shadow-camera-bottom={-9}
          shadow-bias={-0.0005}
        />
        <directionalLight
          position={[-7, 7, -5]}
          intensity={0.62}
          color="#fbcfe8"
        />
      </>
    );
  }

  if (variant === 'room') {
    return (
      <>
        <color attach="background" args={['#1d2944']} />
        <fog attach="fog" args={['#1d2944', 20, 44]} />

        <hemisphereLight args={['#fef3c7', '#334155', 1.02]} />
        <directionalLight
          position={[6, 13, 8]}
          intensity={1.82}
          color="#fffbeb"
          castShadow={!isSoftwareGl}
          shadow-mapSize-width={shadowSize}
          shadow-mapSize-height={shadowSize}
          shadow-camera-near={1}
          shadow-camera-far={30}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={9}
          shadow-camera-bottom={-9}
          shadow-bias={-0.0005}
        />
        <directionalLight
          position={[-7, 7, -5]}
          intensity={0.7}
          color="#93c5fd"
        />
      </>
    );
  }

  return (
    <>
      <color attach="background" args={['#09111f']} />
      <fog attach="fog" args={['#09111f', 15, 34]} />

      <hemisphereLight args={['#93c5fd', '#1e293b', 0.85]} />
      <directionalLight
        position={[7, 12, 6]}
        intensity={2.1}
        color="#fff4e0"
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={1}
        shadow-camera-far={28}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-bias={-0.0005}
      />
      <directionalLight
        position={[-7, 6, -6]}
        intensity={0.75}
        color="#38bdf8"
      />
    </>
  );
};
