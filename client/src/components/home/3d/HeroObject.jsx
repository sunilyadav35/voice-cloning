import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshTransmissionMaterial } from "@react-three/drei";
import * as THREE from "three";
import { keyframe } from "./timelineMath";

const NODE_COUNT = 10;

function useNodePositions(radius) {
  return useMemo(() => {
    const pts = [];
    for (let i = 0; i < NODE_COUNT; i++) {
      // Fibonacci sphere distribution — evenly spread "component" nodes
      const phi = Math.acos(1 - (2 * (i + 0.5)) / NODE_COUNT);
      const theta = Math.PI * (1 + Math.sqrt(5)) * (i + 0.5);
      pts.push(
        new THREE.Vector3(
          radius * Math.sin(phi) * Math.cos(theta),
          radius * Math.sin(phi) * Math.sin(theta),
          radius * Math.cos(phi)
        )
      );
    }
    return pts;
  }, [radius]);
}

/**
 * The hero 3D object: a transmissive glass shell around a glowing core,
 * orbital rings, and Fibonacci-distributed "component" nodes that explode
 * outward in the "system" section. Everything is procedural geometry
 * (no GLB) — see base.js-style comment: swap for a real GLTF model later
 * by replacing the geometry/material inside this component only.
 */
export default function HeroObject({ sceneState, pointer, quality }) {
  const group = useRef(null);
  const shellRef = useRef(null);
  const shellMatRef = useRef(null);
  const coreRef = useRef(null);
  const ring1 = useRef(null);
  const ring2 = useRef(null);
  const ring3 = useRef(null);
  const nodeMeshes = useRef([]);
  const lineRefs = useRef([]);

  const basePositions = useNodePositions(1.05);

  useFrame((state, delta) => {
    const t = sceneState.current.t;

    const shellFade = keyframe(t, [
      [0, 0],
      [0.26, 1],
      [0.5, 1],
      [0.7, 0.15],
      [0.88, 0],
    ]);
    const coreGlow = keyframe(t, [
      [0, 0.12],
      [0.3, 0.12],
      [0.48, 1],
      [0.68, 0.85],
      [0.85, 0.22],
      [1, 0.22],
    ]);
    const explode = keyframe(t, [
      [0, 0],
      [0.5, 0],
      [0.6, 1],
      [0.72, 1],
      [0.86, 0],
    ]);

    if (group.current) {
      const idle = state.clock.elapsedTime * 0.06;
      const targetY = idle + t * Math.PI * 1.3;
      group.current.rotation.y += (targetY - group.current.rotation.y) * 0.02;

      const targetRotX = pointer.current.y * 0.16;
      const targetRotZ = -pointer.current.x * 0.1;
      group.current.rotation.x += (targetRotX - group.current.rotation.x) * 0.04;
      group.current.rotation.z += (targetRotZ - group.current.rotation.z) * 0.04;
    }

    if (shellMatRef.current) {
      shellMatRef.current.opacity = THREE.MathUtils.lerp(1, 0.3, shellFade);
      shellMatRef.current.transmission = THREE.MathUtils.lerp(0.92, 0.99, shellFade);
    }

    if (coreRef.current) {
      const mat = coreRef.current.material;
      const target = THREE.MathUtils.lerp(1, 5.5, coreGlow);
      mat.emissiveIntensity += (target - mat.emissiveIntensity) * 0.08;
    }

    const ringFade = 1 - coreGlow * 0.7;
    [ring1, ring2, ring3].forEach((r, i) => {
      if (!r.current) return;
      r.current.rotation.x += delta * (0.18 + i * 0.05);
      r.current.rotation.y += delta * (0.12 + i * 0.03);
      const mat = r.current.material;
      const targetOpacity = Math.max(0.08, ringFade) * (0.7 - i * 0.08);
      mat.opacity += (targetOpacity - mat.opacity) * 0.05;
    });

    nodeMeshes.current.forEach((mesh, i) => {
      if (!mesh) return;
      const base = basePositions[i];
      const exploded = base.clone().multiplyScalar(1 + explode * 1.7);
      mesh.position.lerp(exploded, 0.09);

      const line = lineRefs.current[i];
      if (line) {
        const positions = line.geometry.attributes.position;
        positions.setXYZ(1, mesh.position.x, mesh.position.y, mesh.position.z);
        positions.needsUpdate = true;
        line.material.opacity = explode * 0.45;
      }
    });
  });

  return (
    <group ref={group}>
      <mesh ref={shellRef}>
        <icosahedronGeometry args={[1.55, quality.highQuality ? 3 : 1]} />
        {quality.highQuality ? (
          <MeshTransmissionMaterial
            ref={shellMatRef}
            transmission={0.94}
            roughness={0.06}
            thickness={0.7}
            ior={1.35}
            chromaticAberration={0.02}
            anisotropy={0.25}
            distortion={0.04}
            distortionScale={0.15}
            temporalDistortion={0.08}
            color="#bfe9ff"
            transparent
            opacity={1}
          />
        ) : (
          <meshPhysicalMaterial
            ref={shellMatRef}
            color="#bfe9ff"
            transparent
            opacity={0.6}
            roughness={0.15}
            metalness={0.1}
            transmission={0.6}
          />
        )}
      </mesh>

      <mesh>
        <icosahedronGeometry args={[1.08, 1]} />
        <meshBasicMaterial color="#4fd1ff" wireframe transparent opacity={0.22} />
      </mesh>

      <mesh ref={coreRef}>
        <sphereGeometry args={[0.32, 32, 32]} />
        <meshStandardMaterial
          color="#0af0ff"
          emissive="#22d3ff"
          emissiveIntensity={1}
          roughness={0.25}
          metalness={0.25}
        />
      </mesh>
      <pointLight color="#4fd1ff" intensity={3.5} distance={4.5} decay={2} />

      <mesh ref={ring1} rotation={[Math.PI / 3, 0, 0]}>
        <torusGeometry args={[0.82, 0.007, 16, 128]} />
        <meshStandardMaterial color="#7fd8ff" emissive="#3fb8ff" emissiveIntensity={0.6} transparent opacity={0.7} />
      </mesh>
      <mesh ref={ring2} rotation={[0, Math.PI / 4, Math.PI / 6]}>
        <torusGeometry args={[0.98, 0.006, 16, 128]} />
        <meshStandardMaterial color="#ffd8a8" emissive="#e8a33d" emissiveIntensity={0.35} transparent opacity={0.5} />
      </mesh>
      <mesh ref={ring3} rotation={[Math.PI / 2, Math.PI / 5, 0]}>
        <torusGeometry args={[0.66, 0.005, 16, 128]} />
        <meshStandardMaterial color="#bfeaff" emissive="#4fd1ff" emissiveIntensity={0.5} transparent opacity={0.6} />
      </mesh>

      {basePositions.map((p, i) => (
        <group key={i}>
          <mesh position={p} ref={(el) => (nodeMeshes.current[i] = el)}>
            <sphereGeometry args={[0.04, 16, 16]} />
            <meshStandardMaterial color="#eaffff" emissive="#4fd1ff" emissiveIntensity={1.3} />
          </mesh>
          <line ref={(el) => (lineRefs.current[i] = el)}>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                count={2}
                array={new Float32Array([0, 0, 0, p.x, p.y, p.z])}
                itemSize={3}
              />
            </bufferGeometry>
            <lineBasicMaterial color="#4fd1ff" transparent opacity={0} />
          </line>
        </group>
      ))}
    </group>
  );
}
