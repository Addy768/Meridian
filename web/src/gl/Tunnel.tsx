"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface Props {
  /** Follow page scroll (landing) or drift slowly in place (inner pages). */
  mode?: "scroll" | "drift";
  /** 0–1, dims the scene behind dense UI. */
  intensity?: number;
  /** Tint of the light lines; follows the city's tier on detail pages. */
  tint?: string;
}

const DEPTH = 220;
const RADIUS = 9;

function circuitPath(rand: () => number) {
  // A strand running down the tunnel wall with occasional angular kinks, like a trace on a board
  const pts: THREE.Vector3[] = [];
  const nodes: THREE.Vector3[] = [];
  let theta = rand() * Math.PI * 2;
  let r = RADIUS * (0.55 + rand() * 0.75);
  let z = 8 - rand() * 30;
  pts.push(new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r, z));
  while (z > -DEPTH) {
    z -= 6 + rand() * 22;
    if (rand() < 0.35) {
      theta += (rand() - 0.5) * 0.35;
      r = Math.max(2.5, r + (rand() - 0.5) * 2.5);
      const p = new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r, z);
      pts.push(p);
      if (rand() < 0.5) nodes.push(p.clone());
    } else {
      pts.push(new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r, z));
    }
  }
  return { pts, nodes };
}

function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pointVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSize;
  attribute float aPhase;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float twinkle = 0.55 + 0.45 * sin(uTime * 1.6 + aPhase);
    float fade = smoothstep(${DEPTH.toFixed(1)} * 0.85, 4.0, -mv.z) * smoothstep(0.0, 3.0, -mv.z);
    vAlpha = twinkle * fade;
    gl_PointSize = aSize * uPixelRatio * (38.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const pointFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
  }
`;

export function Tunnel({ mode = "scroll", intensity = 1, tint = "#2f55e6" }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const settings = useRef({ intensity, tint });
  const [supported, setSupported] = useState(true);

  settings.current = { intensity, tint };

  useEffect(() => {
    const el = mount.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setSupported(false);
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x050507, 1);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x050507, 20, DEPTH * 0.75);
    const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
    camera.position.set(0, 0, 10);

    const rand = mulberry(7);
    const disposables: { dispose(): void }[] = [];

    // --- dust & stars filling the tube ---------------------------------
    const STAR_COUNT = window.innerWidth < 700 ? 3500 : 7000;
    const pos = new Float32Array(STAR_COUNT * 3);
    const size = new Float32Array(STAR_COUNT);
    const phase = new Float32Array(STAR_COUNT);
    for (let i = 0; i < STAR_COUNT; i++) {
      const a = rand() * Math.PI * 2;
      const r = 0.4 + Math.pow(rand(), 0.6) * RADIUS * 1.9;
      pos.set([Math.cos(a) * r, Math.sin(a) * r, 12 - rand() * (DEPTH + 20)], i * 3);
      size[i] = rand() < 0.04 ? 3.2 + rand() * 2 : 0.8 + rand() * 1.6;
      phase[i] = rand() * 10;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    starGeo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    const starMat = new THREE.ShaderMaterial({
      vertexShader: pointVertex,
      fragmentShader: pointFragment,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uColor: { value: new THREE.Color("#a9c4ff") },
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(starGeo, starMat));
    disposables.push(starGeo, starMat);

    // --- circuit strands + nodes ----------------------------------------
    const lineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(settings.current.tint),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const strands: THREE.Vector3[][] = [];
    const nodePositions: number[] = [];
    const STRANDS = window.innerWidth < 700 ? 46 : 80;
    for (let i = 0; i < STRANDS; i++) {
      const { pts, nodes } = circuitPath(rand);
      strands.push(pts);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      scene.add(new THREE.Line(geo, lineMat));
      disposables.push(geo);
      nodes.forEach((n) => nodePositions.push(n.x, n.y, n.z));
    }
    disposables.push(lineMat);

    const nodeCount = nodePositions.length / 3;
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute("position", new THREE.Float32BufferAttribute(nodePositions, 3));
    nodeGeo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(nodeCount).fill(5), 1));
    nodeGeo.setAttribute("aPhase", new THREE.BufferAttribute(Float32Array.from({ length: nodeCount }, () => rand() * 10), 1));
    const nodeMat = starMat.clone();
    nodeMat.uniforms.uColor.value = new THREE.Color("#4f7dff");
    scene.add(new THREE.Points(nodeGeo, nodeMat));
    disposables.push(nodeGeo, nodeMat);

    // --- pulses travelling along strands --------------------------------
    const PULSES = 70;
    const pulseState = Array.from({ length: PULSES }, () => ({
      strand: Math.floor(rand() * strands.length),
      t: rand(),
      speed: 0.02 + rand() * 0.05,
    }));
    const pulsePos = new Float32Array(PULSES * 3);
    const pulseGeo = new THREE.BufferGeometry();
    pulseGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3));
    pulseGeo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(PULSES).fill(9), 1));
    pulseGeo.setAttribute("aPhase", new THREE.BufferAttribute(new Float32Array(PULSES).fill(1.57), 1));
    const pulseMat = starMat.clone();
    pulseMat.uniforms.uColor.value = new THREE.Color("#9fbcff");
    scene.add(new THREE.Points(pulseGeo, pulseMat));
    disposables.push(pulseGeo, pulseMat);

    const samplePulse = (pts: THREE.Vector3[], t: number, out: THREE.Vector3) => {
      const f = t * (pts.length - 1);
      const i = Math.min(Math.floor(f), pts.length - 2);
      return out.lerpVectors(pts[i], pts[i + 1], f - i);
    };

    // --- rings along the tunnel + the core at the end ---------------------
    const ringMat = new THREE.LineBasicMaterial({ color: 0x3355cc, transparent: true, opacity: 0.18 });
    for (let z = -20; z > -DEPTH; z -= 28) {
      const g = new THREE.BufferGeometry().setFromPoints(
        new THREE.EllipseCurve(0, 0, RADIUS * 1.25, RADIUS * 1.25).getPoints(128).map((p) => new THREE.Vector3(p.x, p.y, z)),
      );
      scene.add(new THREE.LineLoop(g, ringMat));
      disposables.push(g);
    }
    disposables.push(ringMat);

    const core = new THREE.Group();
    const coreDisk = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64), new THREE.MeshBasicMaterial({ color: 0x020205, fog: false }));
    const haloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color("#5b86ff") } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
        void main(){
          float d = length(vUv - 0.5) * 2.0;
          float ring = smoothstep(0.06, 0.0, abs(d - 0.36)) * (0.85 + 0.15 * sin(uTime * 2.0));
          float glow = smoothstep(1.0, 0.36, d) * 0.35;
          gl_FragColor = vec4(uColor, (ring + glow * step(0.36, d)) );
        }`,
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), haloMat);
    halo.position.z = 0.01;
    core.add(coreDisk, halo);
    core.position.z = -DEPTH + 10;
    core.visible = mode === "scroll";
    scene.add(core);
    disposables.push(coreDisk.geometry, coreDisk.material as THREE.Material, halo.geometry, haloMat);

    // --- interaction ---------------------------------------------------
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onMove);

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // --- loop ------------------------------------------------------------
    const clock = new THREE.Clock();
    let progress = 0;
    let driftZ = 0;
    let frame = 0;
    const tmp = new THREE.Vector3();
    const tintColor = new THREE.Color();

    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      if (mode === "scroll") {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const target = max > 0 ? window.scrollY / max : 0;
        progress += (target - progress) * Math.min(dt * 4, 1);
        camera.position.z = 10 - progress * (DEPTH - 36);
      } else {
        driftZ = (driftZ + dt * (reduced ? 0 : 1.6)) % 56;
        camera.position.z = 10 - driftZ;
      }

      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;
      camera.position.x = mouse.x * 0.9;
      camera.position.y = -mouse.y * 0.6;
      camera.lookAt(mouse.x * 0.3, -mouse.y * 0.2, camera.position.z - 30);
      camera.rotation.z = reduced ? 0 : t * 0.015;

      const { intensity: k, tint: currentTint } = settings.current;
      lineMat.color.lerp(tintColor.set(currentTint), 0.05);
      lineMat.opacity = 0.4 * k;
      starMat.uniforms.uOpacity.value = 0.6 + 0.4 * k;
      nodeMat.uniforms.uOpacity.value = k;
      pulseMat.uniforms.uOpacity.value = k;
      starMat.uniforms.uTime.value = t;
      nodeMat.uniforms.uTime.value = t;
      haloMat.uniforms.uTime.value = t;

      if (!reduced) {
        pulseState.forEach((p, i) => {
          p.t += p.speed * dt;
          if (p.t > 1) {
            p.t = 0;
            p.strand = Math.floor(Math.random() * strands.length);
          }
          samplePulse(strands[p.strand], p.t, tmp);
          pulsePos.set([tmp.x, tmp.y, tmp.z], i * 3);
        });
        pulseGeo.attributes.position.needsUpdate = true;
      }

      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    tick();

    const onVisibility = () => {
      if (document.hidden) cancelAnimationFrame(frame);
      else {
        clock.getDelta();
        frame = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVisibility);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [mode]);

  return (
    <div
      ref={mount}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 [&>canvas]:block [&>canvas]:h-full [&>canvas]:w-full"
      style={
        supported
          ? undefined
          : { background: "radial-gradient(circle at 50% 50%, #0c1640 0%, #050507 65%)" }
      }
    />
  );
}
