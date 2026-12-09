import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { PhoneRecord } from '../data/schema';
import { buildStoryBeats } from '../lib/storyBeats';
import iphoneBackUrl from '../assets/iphone-15-back.png';

gsap.registerPlugin(ScrollTrigger);

const CRACK_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CRACK_FRAGMENT_SHADER = `
  uniform float uProgress;
  uniform float uTime;
  uniform sampler2D uBackTexture;
  uniform float uHasTexture;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewPos;

  float sdRoundedRect(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  vec2 hash22(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453123);
  }

  // Procedural Voronoi edge distance for glass crack pattern
  float voronoiCrack(vec2 x) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    vec2 mg, mr;
    float md = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < md) {
          md = d;
          mr = r;
          mg = g;
        }
      }
    }
    md = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = mg + vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        vec2 r = g + o - f;
        if (dot(mr - r, mr - r) > 0.00001) {
          md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
        }
      }
    }
    return md;
  }

  void main() {
    // Clip plane to rounded-rectangle silhouette matching the 1.12 x 2.36 back glass
    vec2 aspectPos = (vUv - 0.5) * vec2(1.12, 2.36);
    float edgeDist = sdRoundedRect(aspectPos, vec2(0.56, 1.18), 0.14);
    if (edgeDist > 0.0) discard;
    float edgeAA = 1.0 - smoothstep(-0.008, 0.0, edgeDist);

    vec2 centered = (vUv - 0.5) * vec2(1.0, 2.0);
    float distCenter = length(centered - vec2(0.06, 0.14));
    float crackDist = voronoiCrack(vUv * vec2(6.0, 12.0));
    float crackMask = 1.0 - smoothstep(0.008, 0.038, crackDist);

    // Dissolve cracks radially as uProgress goes from 0 -> 1
    float healThreshold = uProgress * 1.45;
    float visibleCrack = crackMask * smoothstep(healThreshold - 0.18, healThreshold + 0.05, 1.0 - distCenter * 0.65);

    // Subtle specular + refraction-style highlight
    vec3 normal = normalize(vNormal + vec3(visibleCrack * 0.28, -visibleCrack * 0.22, 0.0));
    vec3 viewDir = normalize(vViewPos);
    vec3 lightDir = normalize(vec3(0.45, 0.75, 1.0));
    vec3 halfVec = normalize(lightDir + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 64.0);
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), viewDir), 0.0), 3.0);

    vec3 baseGlass = uHasTexture > 0.5
      ? texture2D(uBackTexture, vUv).rgb
      : vec3(0.09, 0.105, 0.125);
    vec3 crackColor = vec3(0.87, 0.70, 0.36); // oxidized brass edge reflection
    vec3 col = mix(baseGlass, crackColor, visibleCrack * 0.78) + vec3(spec * 0.32) + vec3(fresnel * 0.06);

    float alpha = edgeAA * (0.96 + visibleCrack * 0.04);
    gl_FragColor = vec4(col, alpha);
  }
`;

interface PhoneSceneProps {
  progressRef: React.MutableRefObject<number>;
}

const CameraLens: React.FC<{ position: [number, number, number]; radius?: number }> = ({
  position,
  radius = 0.11,
}) => (
  <group position={position}>
    {/* Outer anodized bezel */}
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[radius, radius, 0.035, 24]} />
      <meshStandardMaterial color="#363c46" metalness={0.85} roughness={0.22} />
    </mesh>
    {/* Inner dark lens glass */}
    <mesh position={[0, 0, 0.014]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[radius * 0.72, radius * 0.72, 0.015, 24]} />
      <meshStandardMaterial color="#0b0d12" metalness={0.95} roughness={0.08} />
    </mesh>
    {/* Subtle optical ring */}
    <mesh position={[0, 0, 0.019]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[radius * 0.28, radius * 0.28, 0.01, 16]} />
      <meshStandardMaterial color="#253447" metalness={0.6} roughness={0.15} />
    </mesh>
  </group>
);

const ProceduralPhoneScene: React.FC<PhoneSceneProps> = ({ progressRef }) => {
  const { size } = useThree();
  const isWide = size.width >= 900;

  const groupRef = useRef<THREE.Group>(null);
  const backGlassGroupRef = useRef<THREE.Group>(null);
  const batteryGroupRef = useRef<THREE.Group>(null);
  const pcbGroupRef = useRef<THREE.Group>(null);
  const screenGroupRef = useRef<THREE.Group>(null);
  const screwsRef = useRef<THREE.Group>(null);
  const toolsGroupRef = useRef<THREE.Group>(null);
  const duoGroupRef = useRef<THREE.Group>(null);
  const shaderRef = useRef<THREE.ShaderMaterial>(null);

  const [backTexture, setBackTexture] = useState<THREE.Texture | null>(null);

  const crackUniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uBackTexture: { value: new THREE.Texture() },
      uHasTexture: { value: 0 },
    }),
    []
  );

  useEffect(() => {
    let active = true;
    const loader = new THREE.TextureLoader();
    loader.load(iphoneBackUrl, (tex) => {
      if (!active) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
      setBackTexture(tex);
      if (shaderRef.current) {
        shaderRef.current.uniforms.uBackTexture.value = tex;
        shaderRef.current.uniforms.uHasTexture.value = 1;
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useFrame((state, delta) => {
    const p = progressRef.current;
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value += delta;
    }

    // Smoothly choreographed 5-beat curve
    // Beat 0 (0.0-0.18): Hero shattered phone
    // Beat 1 (0.18-0.42): Back glass lifts, screws lift, layers separate cleanly
    // Beat 2 (0.42-0.64): Drivers enter alongside open battery
    // Beat 3 (0.64-0.86): Glass heals, enclosure closes, dual silhouettes slide in
    // Beat 4 (0.86-1.00): Steady hand-off
    const explodeT =
      p < 0.14
        ? 0
        : p < 0.36
          ? THREE.MathUtils.smoothstep(p, 0.14, 0.36)
          : p < 0.64
            ? 1
            : p < 0.8
              ? 1 - THREE.MathUtils.smoothstep(p, 0.64, 0.8)
              : 0;

    const healT = p < 0.6 ? 0 : THREE.MathUtils.smoothstep(p, 0.6, 0.82);
    if (shaderRef.current) {
      shaderRef.current.uniforms.uProgress.value = THREE.MathUtils.lerp(
        shaderRef.current.uniforms.uProgress.value,
        healT,
        0.16
      );
    }

    const toolsT =
      p > 0.38 && p < 0.66
        ? Math.sin(((p - 0.38) / 0.28) * Math.PI)
        : 0;

    const duoT = p > 0.72 ? THREE.MathUtils.smoothstep(p, 0.72, 0.88) : 0;

    // Exploded Z-layers
    if (backGlassGroupRef.current) {
      backGlassGroupRef.current.position.z = THREE.MathUtils.lerp(
        backGlassGroupRef.current.position.z,
        0.095 + explodeT * 0.85,
        0.14
      );
      backGlassGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        backGlassGroupRef.current.rotation.y,
        explodeT * 0.12,
        0.12
      );
    }

    if (screwsRef.current) {
      screwsRef.current.position.z = THREE.MathUtils.lerp(
        screwsRef.current.position.z,
        0.06 + explodeT * 0.58,
        0.14
      );
    }

    if (batteryGroupRef.current) {
      batteryGroupRef.current.position.z = THREE.MathUtils.lerp(
        batteryGroupRef.current.position.z,
        0.015 + explodeT * 0.28,
        0.14
      );
    }

    if (pcbGroupRef.current) {
      pcbGroupRef.current.position.z = THREE.MathUtils.lerp(
        pcbGroupRef.current.position.z,
        -0.01 + explodeT * 0.06,
        0.14
      );
    }

    if (screenGroupRef.current) {
      screenGroupRef.current.position.z = THREE.MathUtils.lerp(
        screenGroupRef.current.position.z,
        -0.085 - explodeT * 0.45,
        0.14
      );
    }

    if (toolsGroupRef.current) {
      const baseX = isWide ? 1.85 : 1.05;
      toolsGroupRef.current.position.x = THREE.MathUtils.lerp(
        toolsGroupRef.current.position.x,
        baseX + 0.55 - toolsT * 0.55,
        0.12
      );
      const s = THREE.MathUtils.lerp(
        toolsGroupRef.current.scale.x,
        toolsT > 0.04 ? 1 : 0.001,
        0.14
      );
      toolsGroupRef.current.scale.setScalar(s);
    }

    if (duoGroupRef.current) {
      const targetX = isWide ? 0.82 : 0.0;
      const targetY = isWide ? 0.05 : 0.45;
      duoGroupRef.current.position.x = THREE.MathUtils.lerp(
        duoGroupRef.current.position.x,
        targetX,
        0.12
      );
      duoGroupRef.current.position.y = THREE.MathUtils.lerp(
        duoGroupRef.current.position.y,
        targetY - (1 - duoT) * 2.4,
        0.12
      );
      duoGroupRef.current.visible = duoT > 0.02;
    }

    if (groupRef.current) {
      const restX = isWide ? 0.85 : 0.0;
      const restY = isWide ? 0.05 : 0.48;
      // Fade/shift primary phone out as duo enters
      const targetPosX = restX - duoT * (isWide ? 0.35 : 0.0);
      groupRef.current.position.x = THREE.MathUtils.lerp(
        groupRef.current.position.x,
        targetPosX,
        0.1
      );
      groupRef.current.position.y = THREE.MathUtils.lerp(
        groupRef.current.position.y,
        restY,
        0.1
      );
      groupRef.current.scale.setScalar(
        THREE.MathUtils.lerp(groupRef.current.scale.x, 1 - duoT * 0.99, 0.12)
      );
      groupRef.current.visible = duoT < 0.96;

      // Eased architectural 3/4 view (no decorative spinning)
      const targetRotY = -0.32 + explodeT * 0.58;
      const targetRotX = 0.1 + explodeT * 0.1;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY,
        0.1
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        targetRotX,
        0.1
      );
    }

    state.camera.position.z = THREE.MathUtils.lerp(
      state.camera.position.z,
      (isWide ? 4.1 : 4.7) + explodeT * 0.45,
      0.08
    );
  });

  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[5, 7, 6]} intensity={1.7} color="#fff7eb" />
      <directionalLight position={[-5, 2, 4]} intensity={0.75} color="#dfb15b" />
      <directionalLight position={[0, -5, -4]} intensity={0.45} color="#7d94b5" />

      {/* Main Exploding Phone (Procedural iPhone silhouette, no logos) */}
      <group ref={groupRef} position={[isWide ? 0.85 : 0, isWide ? 0.05 : 0.48, 0]}>
        {/* Flat-edge anodized aluminum/titanium frame with rounded corners */}
        <RoundedBox args={[1.18, 2.42, 0.13]} radius={0.16} smoothness={6}>
          <meshStandardMaterial color="#3b404a" metalness={0.85} roughness={0.25} />
        </RoundedBox>

        {/* Side Buttons (Action button, Volume Up/Down, Side Power button) */}
        <RoundedBox args={[0.024, 0.28, 0.04]} radius={0.01} position={[0.595, 0.34, 0]}>
          <meshStandardMaterial color="#4e5563" metalness={0.85} roughness={0.24} />
        </RoundedBox>
        <RoundedBox args={[0.024, 0.1, 0.036]} radius={0.008} position={[-0.595, 0.62, 0]}>
          <meshStandardMaterial color="#4e5563" metalness={0.85} roughness={0.24} />
        </RoundedBox>
        <RoundedBox args={[0.024, 0.19, 0.04]} radius={0.01} position={[-0.595, 0.38, 0]}>
          <meshStandardMaterial color="#4e5563" metalness={0.85} roughness={0.24} />
        </RoundedBox>
        <RoundedBox args={[0.024, 0.19, 0.04]} radius={0.01} position={[-0.595, 0.13, 0]}>
          <meshStandardMaterial color="#4e5563" metalness={0.85} roughness={0.24} />
        </RoundedBox>

        {/* Bottom USB-C Port Recess */}
        <RoundedBox args={[0.18, 0.02, 0.05]} radius={0.008} position={[0, -1.21, 0]}>
          <meshStandardMaterial color="#0b0d10" metalness={0.4} roughness={0.6} />
        </RoundedBox>

        {/* Internal PCB / Logic Board + MagSafe-style Copper Coil */}
        <group ref={pcbGroupRef} position={[0, 0, -0.01]}>
          <RoundedBox args={[0.3, 1.82, 0.03]} radius={0.02} position={[-0.34, 0.08, 0]}>
            <meshStandardMaterial color="#182b24" metalness={0.3} roughness={0.55} />
          </RoundedBox>
          {/* Brass/gold connector pads */}
          <RoundedBox args={[0.12, 0.08, 0.036]} radius={0.005} position={[-0.34, 0.48, 0.004]}>
            <meshStandardMaterial color="#dfb15b" metalness={0.85} roughness={0.25} />
          </RoundedBox>
          <RoundedBox args={[0.12, 0.08, 0.036]} radius={0.005} position={[-0.34, -0.35, 0.004]}>
            <meshStandardMaterial color="#dfb15b" metalness={0.85} roughness={0.25} />
          </RoundedBox>
          {/* Copper induction coil ring */}
          <mesh position={[0.08, 0.02, 0.025]}>
            <torusGeometry args={[0.28, 0.02, 12, 36]} />
            <meshStandardMaterial color="#c98542" metalness={0.85} roughness={0.25} />
          </mesh>
        </group>

        {/* Internal Battery Slab + Pull Tab + Flex Cable */}
        <group ref={batteryGroupRef} position={[0.12, -0.1, 0.015]}>
          <RoundedBox args={[0.66, 1.4, 0.065]} radius={0.03} smoothness={3}>
            <meshStandardMaterial color="#232730" metalness={0.45} roughness={0.45} />
          </RoundedBox>
          {/* Oxidized brass battery label/stripe */}
          <RoundedBox args={[0.5, 0.22, 0.068]} radius={0.01} position={[0, 0.15, 0.002]}>
            <meshStandardMaterial color="#dfb15b" metalness={0.5} roughness={0.4} />
          </RoundedBox>
          {/* Adhesive pull-tab strip */}
          <RoundedBox args={[0.14, 0.12, 0.02]} radius={0.005} position={[0, -0.74, 0.02]}>
            <meshStandardMaterial color="#e6e2d8" roughness={0.5} />
          </RoundedBox>
          {/* Flex ribbon cable */}
          <RoundedBox args={[0.16, 0.06, 0.015]} radius={0.004} position={[-0.36, 0.35, 0.01]}>
            <meshStandardMaterial color="#b88435" metalness={0.6} roughness={0.35} />
          </RoundedBox>
        </group>

        {/* 4 Tiny Metallic Screws */}
        <group ref={screwsRef} position={[0, 0, 0.06]}>
          {[
            [-0.42, 0.9],
            [0.42, 0.9],
            [-0.42, -0.9],
            [0.42, -0.9],
          ].map(([x, y], idx) => (
            <mesh key={idx} position={[x, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.024, 0.024, 0.06, 12]} />
              <meshStandardMaterial color="#d8dce3" metalness={0.9} roughness={0.2} />
            </mesh>
          ))}
        </group>

        {/* Front Screen Assembly with Dynamic Island pill */}
        <group ref={screenGroupRef} position={[0, 0, -0.085]}>
          <RoundedBox args={[1.12, 2.36, 0.035]} radius={0.14} smoothness={5}>
            <meshStandardMaterial color="#0b0c10" metalness={0.3} roughness={0.18} />
          </RoundedBox>
          {/* Dynamic Island pill cutout */}
          <RoundedBox args={[0.3, 0.075, 0.01]} radius={0.035} position={[0, 0.98, -0.018]}>
            <meshStandardMaterial color="#040507" metalness={0.1} roughness={0.4} />
          </RoundedBox>
        </group>

        {/* Back Glass: Real iPhone 15 back texture + Voronoi Crack & Heal Shader */}
        <group ref={backGlassGroupRef} position={[0, 0, 0.095]}>
          <RoundedBox args={[1.12, 2.36, 0.018]} radius={0.14} smoothness={5} position={[0, 0, -0.005]}>
            <meshStandardMaterial color="#1a1e26" metalness={0.4} roughness={0.2} />
          </RoundedBox>
          <mesh position={[0, 0, 0.006]}>
            <planeGeometry args={[1.12, 2.36]} />
            <shaderMaterial
              ref={shaderRef}
              vertexShader={CRACK_VERTEX_SHADER}
              fragmentShader={CRACK_FRAGMENT_SHADER}
              uniforms={crackUniforms}
              transparent
            />
          </mesh>
        </group>
      </group>

      {/* Precision Driver Silhouettes (Beat 2) */}
      <group
        ref={toolsGroupRef}
        position={[isWide ? 1.85 : 1.05, isWide ? 0.05 : 0.48, 0.35]}
        scale={0.001}
      >
        {[-0.45, 0, 0.45].map((yOffset, i) => (
          <group key={i} position={[0, yOffset, 0]} rotation={[0, 0, Math.PI / 2]}>
            <mesh position={[0, 0.28, 0]}>
              <cylinderGeometry args={[0.048, 0.058, 0.48, 20]} />
              <meshStandardMaterial color="#2d333d" metalness={0.4} roughness={0.45} />
            </mesh>
            {/* Brass collar */}
            <mesh position={[0, 0.02, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 0.06, 20]} />
              <meshStandardMaterial color="#dfb15b" metalness={0.85} roughness={0.25} />
            </mesh>
            {/* Steel shaft */}
            <mesh position={[0, -0.25, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.52, 14]} />
              <meshStandardMaterial color="#d4d8e0" metalness={0.92} roughness={0.18} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Simplified Dual Phone Silhouettes (Beat 3 & 4) */}
      <group
        ref={duoGroupRef}
        position={[isWide ? 0.82 : 0, -2.4, 0]}
        rotation={[0.08, -0.22, 0]}
        visible={false}
      >
        {/* Left: iPhone 15 silhouette with real back texture */}
        <group position={[-0.72, 0, 0]}>
          <RoundedBox args={[0.98, 2.02, 0.1]} radius={0.14} smoothness={5}>
            <meshStandardMaterial color="#2c313a" metalness={0.75} roughness={0.3} />
          </RoundedBox>
          {backTexture && (
            <mesh position={[0, 0, 0.052]}>
              <planeGeometry args={[0.96, 1.98]} />
              <meshStandardMaterial map={backTexture} transparent roughness={0.32} metalness={0.15} />
            </mesh>
          )}
        </group>

        {/* Right: Galaxy S23 Ultra silhouette (sharper corners, vertical quad lenses) */}
        <group position={[0.72, 0, 0]}>
          <RoundedBox args={[1.04, 2.2, 0.11]} radius={0.03} smoothness={2}>
            <meshStandardMaterial color="#20242c" metalness={0.75} roughness={0.3} />
          </RoundedBox>
          <CameraLens position={[-0.32, 0.86, 0.058]} radius={0.075} />
          <CameraLens position={[-0.32, 0.64, 0.058]} radius={0.075} />
          <CameraLens position={[-0.32, 0.42, 0.058]} radius={0.075} />
          <CameraLens position={[-0.14, 0.74, 0.058]} radius={0.055} />
        </group>
      </group>
    </>
  );
};

interface ScrollStory3DProps {
  phones: PhoneRecord[];
}

export const ScrollStory3D: React.FC<ScrollStory3DProps> = ({ phones }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const [activeBeatIndex, setActiveBeatIndex] = useState(0);

  const beats = useMemo(() => buildStoryBeats(phones), [phones]);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const trigger = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        progressRef.current = p;
        const idx = Math.min(beats.length - 1, Math.floor(p * beats.length));
        setActiveBeatIndex(idx);
      },
    });

    return () => {
      trigger.kill();
    };
  }, [beats.length]);

  const activeBeat = beats[activeBeatIndex] ?? beats[0];

  return (
    <section
      className="scroll-story-section"
      aria-label="Interactive battery repair scroll story"
      data-story-mode="3d"
    >
      <div className="container story-skip-bar">
        <a href="#comparison-tool" className="story-skip-link">
          Skip story to comparison
        </a>
      </div>

      <div ref={wrapperRef} className="story-3d-wrapper">
        <div className="story-3d-stage">
          <div className="story-3d-canvas-box" aria-hidden="true">
            <Canvas
              dpr={[1, 2]}
              camera={{ position: [0, 0, 4.2], fov: 38 }}
              gl={{ antialias: true, powerPreference: 'high-performance' }}
            >
              <ProceduralPhoneScene progressRef={progressRef} />
            </Canvas>
          </div>

          <div className="container story-3d-overlay">
            <div className="story-beat-card" aria-live="polite">
              <div className="story-beat-eyebrow">{activeBeat.eyebrow}</div>
              {activeBeatIndex === 0 ? (
                <h1>{activeBeat.title}</h1>
              ) : (
                <h2>{activeBeat.title}</h2>
              )}
              <p style={{ color: 'var(--text-secondary)' }}>{activeBeat.body}</p>

              {activeBeat.driversByPhone && (
                <ul className="story-driver-list">
                  {activeBeat.driversByPhone.map((item) => (
                    <li key={item.model}>
                      <strong>{item.model}:</strong>{' '}
                      {item.drivers.map((d, i) => (
                        <React.Fragment key={d}>
                          {i > 0 && ', '}
                          <code className="mono-tool">{d}</code>
                        </React.Fragment>
                      ))}
                    </li>
                  ))}
                </ul>
              )}

              {activeBeatIndex === 3 && (
                <p style={{ marginTop: 'var(--space-3)', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  Silhouettes shown: {phones.map((p) => p.model).join(' and ')}.
                </p>
              )}

              {activeBeatIndex === beats.length - 1 && (
                <p style={{ marginTop: 'var(--space-3)', marginBottom: 0 }}>
                  <a href="#comparison-tool" className="btn-primary">
                    Jump to comparison
                  </a>
                </p>
              )}

              <div className="story-step-dots" aria-hidden="true">
                {beats.map((b, idx) => (
                  <span
                    key={b.id}
                    className={`story-step-dot ${
                      idx === activeBeatIndex ? 'story-step-dot--active' : ''
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Fixed-height scroll track so content below never shifts */}
        <div className="story-scroll-track" aria-hidden="true">
          {beats.map((b) => (
            <div key={b.id} className="story-scroll-step" />
          ))}
        </div>
      </div>
    </section>
  );
};

export default ScrollStory3D;
