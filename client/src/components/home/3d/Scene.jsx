import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import HeroObject from "./HeroObject";
import Particles from "./Particles";
import { keyframe } from "./timelineMath";

function usePointer() {
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    function handleMove(e) {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    }
    window.addEventListener("pointermove", handleMove, { passive: true });
    return () => window.removeEventListener("pointermove", handleMove);
  }, []);
  return pointer;
}

function CameraRig({ sceneState, pointer }) {
  useFrame(({ camera }) => {
    const t = sceneState.current.t;
    const z = keyframe(t, [
      [0, 5.4],
      [0.3, 4.6],
      [0.48, 3.5],
      [0.68, 4.1],
      [0.88, 5.2],
      [1, 5.4],
    ]);
    const baseX = keyframe(t, [
      [0, 0.75],
      [0.22, 0.75],
      [0.5, 0.1],
      [0.8, 0.1],
      [1, 0.75],
    ]);

    camera.position.z += (z - camera.position.z) * 0.035;
    const targetX = baseX + pointer.current.x * 0.22;
    const targetY = -pointer.current.y * 0.16 + 0.1;
    camera.position.x += (targetX - camera.position.x) * 0.035;
    camera.position.y += (targetY - camera.position.y) * 0.035;
    camera.lookAt(0, 0, 0);
  });
  return null;
}

export default function Scene({ sceneState, quality }) {
  const pointer = usePointer();

  return (
    <Canvas
      dpr={[1, quality.highQuality ? 2 : 1.2]}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
      camera={{ position: [0.75, 0.1, 5.4], fov: 32 }}
    >
      <color attach="background" args={["#030507"]} />
      <fog attach="fog" args={["#030507", 6, 13]} />

      <ambientLight intensity={0.1} />
      <directionalLight position={[3, 4, 4]} intensity={1.1} color="#eaf6ff" />
      <directionalLight position={[-4, -1.5, -3]} intensity={0.55} color="#2f6fff" />
      <pointLight position={[-2.2, 1.6, 2.2]} intensity={0.5} color="#ff9a4d" />

      <Suspense fallback={null}>
        <Environment preset="city" environmentIntensity={0.22} />
        <HeroObject sceneState={sceneState} pointer={pointer} quality={quality} />
        {quality.highQuality && <Particles count={140} />}
      </Suspense>

      <CameraRig sceneState={sceneState} pointer={pointer} />

      {quality.postProcessing && (
        <EffectComposer multisampling={0} disableNormalPass>
          <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.18} luminanceSmoothing={0.3} />
          <ChromaticAberration offset={[0.0006, 0.0006]} blendFunction={BlendFunction.NORMAL} radialModulation={false} modulationOffset={0} />
          <Vignette eskil={false} offset={0.25} darkness={0.9} />
          <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.03} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
