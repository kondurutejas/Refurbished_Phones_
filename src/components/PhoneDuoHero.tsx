/**
 * Scroll-driven 3D hero: an iPhone 18 Pro Max and a Galaxy S26 Ultra fly in
 * from opposite sides, orbit each other while spinning, then settle side by
 * side facing the viewer. Models are procedural (no licensed assets, no logos).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';

type PhoneKind = 'iphone' | 'galaxy';

interface PhoneLook {
  kind: PhoneKind;
  frame: string;
  back: string;
  wallpaper: [string, string, string];
  cornerRadius: number;
  depth: number;
}

const IPHONE: PhoneLook = {
  kind: 'iphone',
  frame: '#d0703a',
  back: '#c4632f',
  wallpaper: ['#ff9a5a', '#a2361b', '#1a0b10'],
  cornerRadius: 0.17,
  depth: 0.11,
};

const GALAXY: PhoneLook = {
  kind: 'galaxy',
  frame: '#7f97b3',
  back: '#2f4a6b',
  wallpaper: ['#6fd0ff', '#2442a8', '#070b1d'],
  cornerRadius: 0.09,
  depth: 0.1,
};

const W = 1;
const H = 2.1;

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** ShapeGeometry with UVs normalised to 0..1 across the shape's bounds. */
function flatPanel(w: number, h: number, r: number): THREE.ShapeGeometry {
  const g = new THREE.ShapeGeometry(roundedRectShape(w, h, r), 24);
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / h + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function makeScreenTexture(look: PhoneLook): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1076;
  const ctx = c.getContext('2d')!;
  const [hi, mid, lo] = look.wallpaper;
  const g = ctx.createLinearGradient(0, 0, c.width * 0.4, c.height);
  g.addColorStop(0, hi);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, lo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);

  // Soft glow blobs
  for (const [x, y, rad, col] of [
    [140, 300, 260, 'rgba(255,255,255,0.22)'],
    [400, 760, 300, 'rgba(0,0,0,0.35)'],
  ] as const) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, c.width, c.height);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.textAlign = 'center';
  ctx.font = '600 150px "IBM Plex Sans", system-ui, sans-serif';
  ctx.fillText('9:41', c.width / 2, 300);
  ctx.font = '500 34px "IBM Plex Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('Battery 100%', c.width / 2, 360);

  // Battery pill
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(c.width / 2 - 70, 900, 140, 60, 18);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.roundRect(c.width / 2 - 60, 910, 120, 40, 10);
  ctx.fill();

  if (look.kind === 'iphone') {
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.roundRect(c.width / 2 - 70, 34, 140, 40, 20);
    ctx.fill();
  } else {
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(c.width / 2, 48, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const Lens: React.FC<{ position: [number, number, number]; r: number; ring: string }> = ({ position, r, ring }) => (
  <group position={position}>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[r, r, 0.05, 40]} />
      <meshStandardMaterial color={ring} metalness={0.9} roughness={0.25} />
    </mesh>
    <mesh position={[0, 0, 0.026]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[r * 0.74, r * 0.74, 0.01, 40]} />
      <meshPhysicalMaterial color="#05070c" metalness={0.6} roughness={0.05} clearcoat={1} />
    </mesh>
    <mesh position={[r * 0.2, r * 0.2, 0.032]}>
      <circleGeometry args={[r * 0.14, 20]} />
      <meshBasicMaterial color="#5b6d92" transparent opacity={0.55} />
    </mesh>
  </group>
);

const PhoneModel: React.FC<{ look: PhoneLook }> = ({ look }) => {
  const { cornerRadius: r, depth: d } = look;

  const body = useMemo(() => {
    const bevel = 0.018;
    const g = new THREE.ExtrudeGeometry(roundedRectShape(W - bevel * 2, H - bevel * 2, r - bevel), {
      depth: d - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 6,
      curveSegments: 24,
    });
    g.translate(0, 0, -(d - bevel * 2) / 2);
    return g;
  }, [r, d]);

  const screenGeo = useMemo(() => flatPanel(W - 0.06, H - 0.06, r - 0.03), [r]);
  const backGeo = useMemo(() => flatPanel(W - 0.03, H - 0.03, r - 0.015), [r]);
  const displayGeo = useMemo(() => flatPanel(W - 0.1, H - 0.1, r - 0.05), [r]);
  const screenTex = useMemo(() => makeScreenTexture(look), [look]);

  useEffect(() => () => {
    body.dispose();
    screenGeo.dispose();
    backGeo.dispose();
    displayGeo.dispose();
    screenTex.dispose();
  }, [body, screenGeo, backGeo, displayGeo, screenTex]);

  return (
    <group>
      {/* Metal frame */}
      <mesh geometry={body} castShadow>
        <meshStandardMaterial color={look.frame} metalness={0.95} roughness={0.28} />
      </mesh>

      {/* Front display */}
      <mesh geometry={screenGeo} position={[0, 0, d / 2 + 0.001]}>
        <meshBasicMaterial color="#050505" />
      </mesh>
      <mesh geometry={displayGeo} position={[0, 0, d / 2 + 0.002]}>
        <meshBasicMaterial map={screenTex} toneMapped={false} />
      </mesh>
      {/* Glass sheen over display */}
      <mesh geometry={screenGeo} position={[0, 0, d / 2 + 0.004]}>
        <meshPhysicalMaterial transparent opacity={0.12} roughness={0} metalness={0} clearcoat={1} color="#ffffff" />
      </mesh>

      {/* Back glass */}
      <mesh geometry={backGeo} position={[0, 0, -d / 2 - 0.001]} rotation={[0, Math.PI, 0]}>
        <meshPhysicalMaterial color={look.back} roughness={0.42} metalness={0.25} clearcoat={0.6} clearcoatRoughness={0.4} />
      </mesh>

      {look.kind === 'iphone' ? <IphoneCameras /> : <GalaxyCameras />}

      {/* Side buttons */}
      <mesh position={[W / 2 + 0.008, 0.45, 0]}>
        <boxGeometry args={[0.02, 0.26, 0.04]} />
        <meshStandardMaterial color={look.frame} metalness={0.95} roughness={0.25} />
      </mesh>
      <mesh position={[look.kind === 'iphone' ? -W / 2 - 0.008 : W / 2 + 0.008, look.kind === 'iphone' ? 0.5 : 0.1, 0]}>
        <boxGeometry args={[0.02, 0.32, 0.04]} />
        <meshStandardMaterial color={look.frame} metalness={0.95} roughness={0.25} />
      </mesh>
    </group>
  );
};

/** Full-width camera plateau with a triangle of lenses, flash and sensor. */
const IphoneCameras: React.FC = () => {
  const z = -IPHONE.depth / 2;
  const plateau = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(roundedRectShape(W - 0.06, 0.62, 0.12), {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 4,
    });
    return g;
  }, []);
  useEffect(() => () => plateau.dispose(), [plateau]);
  return (
    <group position={[0, 0.7, z]} rotation={[0, Math.PI, 0]}>
      <mesh geometry={plateau}>
        <meshStandardMaterial color="#c86634" metalness={0.92} roughness={0.3} />
      </mesh>
      {/* rotated group: +x here is the phone's left when viewed from the back */}
      <group position={[0, 0, 0.04]}>
        <Lens position={[0.27, 0.13, 0]} r={0.12} ring="#2a1a14" />
        <Lens position={[0.27, -0.14, 0]} r={0.12} ring="#2a1a14" />
        <Lens position={[0.04, 0, 0]} r={0.12} ring="#2a1a14" />
        <mesh position={[-0.2, 0.13, 0.01]}>
          <circleGeometry args={[0.045, 24]} />
          <meshStandardMaterial color="#fff6dc" emissive="#fff1c4" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[-0.2, -0.13, 0.01]}>
          <circleGeometry args={[0.035, 24]} />
          <meshStandardMaterial color="#111" />
        </mesh>
      </group>
    </group>
  );
};

/** Vertical column of individual lens rings plus a flash, Ultra-style. */
const GalaxyCameras: React.FC = () => {
  const z = -GALAXY.depth / 2 - 0.005;
  return (
    <group position={[0, 0, z]} rotation={[0, Math.PI, 0]}>
      <Lens position={[0.28, 0.85, 0.01]} r={0.1} ring="#9fb3cc" />
      <Lens position={[0.28, 0.6, 0.01]} r={0.1} ring="#9fb3cc" />
      <Lens position={[0.28, 0.35, 0.01]} r={0.1} ring="#9fb3cc" />
      <Lens position={[0.06, 0.78, 0.01]} r={0.07} ring="#9fb3cc" />
      <Lens position={[0.06, 0.55, 0.01]} r={0.07} ring="#9fb3cc" />
      <mesh position={[0.06, 0.92, 0.012]}>
        <circleGeometry args={[0.03, 20]} />
        <meshStandardMaterial color="#fff6dc" emissive="#fff1c4" emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
};

const smooth = (t: number) => t * t * (3 - 2 * t);
const seg = (p: number, a: number, b: number) => smooth(THREE.MathUtils.clamp((p - a) / (b - a), 0, 1));

interface DuoSceneProps {
  progressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}

const DuoScene: React.FC<DuoSceneProps> = ({ progressRef, pointerRef }) => {
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const rig = useRef<THREE.Group>(null);
  const shown = useRef(0);
  const idleAngle = useRef(0);
  const viewport = useThree((st) => st.viewport);
  const wide = viewport.aspect > 1.05;
  // Keep the pair clear of the headline: right half on wide screens, top half on narrow ones.
  const rigX = wide ? viewport.width * 0.2 : 0;
  const rigY = wide ? 0 : viewport.height * 0.16;
  const rigScale = wide ? Math.min(1, viewport.width / 8.5) : Math.min(0.8, viewport.width / 3.6);

  useFrame((state, delta) => {
    // Ease toward scroll target so wheel steps feel smooth.
    shown.current = THREE.MathUtils.damp(shown.current, progressRef.current, 4, delta);
    const p = shown.current;
    const t = state.clock.elapsedTime;

    const enter = seg(p, 0, 0.3); // fly in from the sides
    const orbit = seg(p, 0.25, 0.7); // circle each other
    const settle = seg(p, 0.65, 0.95); // land side by side, screens forward

    const angle = orbit * Math.PI * 2;
    // Turntable spin while idle at the top; unwinds as the phones settle.
    idleAngle.current = (idleAngle.current + delta * 0.6 * (1 - enter)) % (Math.PI * 2);
    const spread = THREE.MathUtils.lerp(1.65, 1.25, enter);
    const radius = spread * (1 - settle) + 0.95 * settle;

    // side -1 starts on the left (phase π), side 1 on the right (phase 0):
    // opposite points of one circle, so they orbit each other.
    const place = (g: THREE.Group | null, side: 1 | -1, phase: number) => {
      if (!g) return;
      const a = angle + phase;
      const x = Math.cos(a) * radius;
      const z = Math.sin(a) * radius * 0.9 * (1 - settle);
      g.position.set(x, Math.sin(t * 1.1 + phase) * 0.06 + (1 - enter) * -0.4, z);
      // Before scrolling: a slow turntable spin. Scroll in: backs to the viewer,
      // a full spin while orbiting, then screens forward.
      const idle = idleAngle.current * (1 - settle) * side;
      const spin = idle + THREE.MathUtils.lerp(Math.PI, 0, enter) + orbit * Math.PI * 2 * side;
      const finalTilt = -side * 0.22;
      g.rotation.set(
        0.08 * Math.sin(t * 0.7 + phase) * (1 - settle) - 0.06 * settle,
        spin + finalTilt * settle,
        side * 0.18 * (1 - enter) + side * 0.04 * settle
      );
    };
    place(left.current, -1, Math.PI);
    place(right.current, 1, 0);

    if (rig.current) {
      rig.current.position.set(rigX, rigY, 0);
      rig.current.scale.setScalar(rigScale);
      rig.current.rotation.y = THREE.MathUtils.damp(rig.current.rotation.y, pointerRef.current.x * 0.25, 3, delta);
      rig.current.rotation.x = THREE.MathUtils.damp(rig.current.rotation.x, pointerRef.current.y * 0.12, 3, delta);
    }
  });

  return (
    <>
      <color attach="background" args={['#070a12']} />
      <fog attach="fog" args={['#070a12', 7, 14]} />
      <ambientLight intensity={0.25} />
      <spotLight position={[-4, 4, 4]} angle={0.5} penumbra={1} intensity={60} color="#ff9a5a" />
      <spotLight position={[4, 3, 4]} angle={0.5} penumbra={1} intensity={60} color="#6fc4ff" />
      <directionalLight position={[0, 5, 6]} intensity={1.2} />

      <group ref={rig}>
        <group ref={left}>
          <PhoneModel look={IPHONE} />
        </group>
        <group ref={right}>
          <PhoneModel look={GALAXY} />
        </group>
      </group>

      <ContactShadows position={[0, -1.35, 0]} opacity={0.55} scale={8} blur={2.6} far={3} color="#000" />

      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} position={[0, 4, -2]} scale={[8, 2, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={2} position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[4, 6, 1]} color="#ff8a4c" />
        <Lightformer form="rect" intensity={2} position={[5, 1, 2]} rotation-y={-Math.PI / 2} scale={[4, 6, 1]} color="#5ab8ff" />
        <Lightformer form="ring" intensity={1.5} position={[0, 0, 6]} scale={3} color="#ffffff" />
      </Environment>
    </>
  );
};

const BEATS = [
  {
    eyebrow: 'Refurb face-off',
    title: 'Two flagships. One honest answer.',
    body: 'iPhone 18 Pro Max against Galaxy S26 Ultra — or any two phones you are weighing up.',
  },
  {
    eyebrow: 'Battery first',
    title: 'Age is what a refurb hides.',
    body: 'Tell us how old each phone is. We estimate wear, whether the battery should be replaced, and how long it lasts after.',
  },
  {
    eyebrow: 'The verdict',
    title: 'See every difference, side by side.',
    body: 'Battery life, years before it wears out, software updates left and charging — scored for how you use a phone.',
  },
];

export const PhoneDuoHero: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      const p = total > 0 ? THREE.MathUtils.clamp(-rect.top / total, 0, 1) : 0;
      progressRef.current = p;
      setBeat(p < 0.33 ? 0 : p < 0.66 ? 1 : 2);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const onPointerMove = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: ((e.clientX - r.left) / r.width) * 2 - 1,
      y: ((e.clientY - r.top) / r.height) * 2 - 1,
    };
  };

  const active = BEATS[beat];

  return (
    <section ref={sectionRef} className="duo-hero" aria-label="iPhone 18 Pro Max and Galaxy S26 Ultra" data-story-mode="3d">
      <div className="duo-hero__stage" onPointerMove={onPointerMove}>
        <div className="duo-hero__glow duo-hero__glow--a" aria-hidden="true" />
        <div className="duo-hero__glow duo-hero__glow--b" aria-hidden="true" />
        <div className="duo-hero__canvas" aria-hidden="true">
          <Canvas camera={{ position: [0, 0.1, 6], fov: 38 }} dpr={[1, 2]} gl={{ antialias: true }}>
            <DuoScene progressRef={progressRef} pointerRef={pointerRef} />
          </Canvas>
        </div>

        <div className="duo-hero__labels" aria-hidden="true" data-visible={beat === 2}>
          <span className="duo-chip duo-chip--a">iPhone 18 Pro Max</span>
          <span className="duo-chip duo-chip--b">Galaxy S26 Ultra</span>
        </div>

        <div className="duo-hero__copy" aria-live="polite">
          <p className="duo-hero__eyebrow">{active.eyebrow}</p>
          <h1 className="duo-hero__title">{active.title}</h1>
          <p className="duo-hero__body">{active.body}</p>
          <div className="duo-hero__actions">
            <a href="#refurb-advisor" className="duo-btn duo-btn--primary">Compare two phones</a>
            <a href="#comparison-tool" className="duo-btn">Battery repair details</a>
          </div>
        </div>

        <div className="duo-hero__progress" aria-hidden="true">
          {BEATS.map((b, i) => (
            <span key={b.eyebrow} className={i === beat ? 'is-active' : ''} />
          ))}
        </div>
        <div className="duo-hero__scroll-hint" aria-hidden="true" data-hidden={beat > 0}>
          Scroll
        </div>
      </div>
    </section>
  );
};

export default PhoneDuoHero;
