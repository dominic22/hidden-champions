"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import { RING, resolveWorld, type WorldPalette } from "@/lib/worlds";

type Vec3 = [number, number, number];
const TAU = Math.PI * 2;
const R = RING.aperture;
const BRASS = PALETTE.portal.brass;

function polar(a: number, r: number, y: number): Vec3 {
  return [Math.cos(a) * r, y, Math.sin(a) * r];
}

function part(
  bucket: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  hex: string,
  pos: Vec3,
  yaw = 0,
  scale?: Vec3,
) {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  flat.deleteAttribute("uv");
  if (scale) flat.scale(...scale);
  flat.rotateY(yaw).translate(...pos);
  flat.computeVertexNormals();
  const c = new THREE.Color(hex);
  const colors = new Float32Array(flat.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  bucket.push(flat);
}

// Taper each block to fit its neighbours along both edges of the course.
function block(inner: number, outer: number, height: number, arc: number) {
  const geo = new THREE.BoxGeometry(1, height, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const r = p.getX(i) < 0 ? inner : outer;
    p.setXYZ(i, ...polar(p.getZ(i) * arc, r, p.getY(i)));
  }
  return geo;
}

function ribbon(steps: number, edge: (t: number, side: number) => Vec3) {
  const vertices: number[] = [];
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const u = (i + 1) / steps;
    const a = edge(t, -1), b = edge(u, -1), c = edge(u, 1), d = edge(t, 1);
    vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  return new THREE.BufferGeometry().setAttribute(
    "position", new THREE.Float32BufferAttribute(vertices, 3),
  );
}

// Local to RING.y. The steep inner slope reads as a funnel from the lip.
function poolHeight(r: number) {
  return -1 - 8 * (1 - r / R) ** 3;
}

function buildPortal(palette: WorldPalette) {
  // §8: arc stone = the cliffSlate family — five masonry tones that
  // re-dress with the active world around the marigold ring.
  const STONE = [
    palette.terrain.cliffWarm,
    palette.terrain.cliffHigh,
    palette.terrain.cliffSlate,
    palette.terrain.scree,
    palette.terrain.cliffDeep,
  ];
  const stone: THREE.BufferGeometry[] = [];
  const runes: THREE.BufferGeometry[] = [];
  const ribbonBand: THREE.BufferGeometry[] = [];
  const light: THREE.BufferGeometry[] = [];
  const water: THREE.BufferGeometry[] = [];
  const spray: THREE.BufferGeometry[] = [];
  const arc = TAU / 32;
  for (let i = 0; i < 32; i++) {
    const a = arc * i;
    // The plaza is at +1.2. Sink the outer course and keep the coping a
    // shallow step, so a walk-in never appears to pass through a parapet.
    part(stone, block(R - 1.4, R + 5, 22, arc), palette.terrain.cliffDeep, [0, -10.2, 0], -a);
    part(stone, block(R - 1, R + 5, 7, arc), palette.terrain.cliffSlate, [0, -2.3, 0], -a);
    part(stone, block(R + 2.6, R + 6, 2.6, arc * 0.98), STONE[(i + 2) % 5],
      [0, 0.08, 0], -a - arc / 2);
    part(stone, block(R - 1.2, R + 2.6, 1.8, arc * 0.97), STONE[i % 5],
      [0, 0.75, 0], -a);
    part(stone, block(R - 0.8, R - 0.5, 0.16, arc * 0.98), BRASS,
      [0, 1.66, 0], -a);
    if (i % 4 !== 2) {
      part(stone, new THREE.OctahedronGeometry(), palette.terrain.trailEdge,
        polar(a, R + 0.8, 1.65), -a, [1.28, 0.13, 0.94]);
      part(runes, new THREE.OctahedronGeometry(), PALETTE.portal.ribbon,
        polar(a, R + 0.8, 1.75), -a, [0.92, 0.12, 0.55]);
      continue;
    }

    // Eight spillways with twin carved cheeks and a brass header.
    for (const sign of [-1, 1]) {
      const angle = a + sign * 0.081;
      part(stone, block(R - 1.6, R + 4, 2.2, 0.043), palette.terrain.cliffSlate,
        [0, 1.58, 0], -angle);
      part(stone, block(R - 1.7, R + 4.1, 0.33, 0.049), palette.terrain.cliffHigh,
        [0, 2.76, 0], -angle);
    }
    part(stone, block(R + 2.5, R + 4.2, 3.4, 0.21), palette.terrain.cliffWarm, [0, 1.48, 0], -a);
    part(stone, block(R + 2.4, R + 4.3, 0.3, 0.22), BRASS, [0, 3.21, 0], -a);
    for (let j = -3; j <= 3; j++) {
      const stream = ribbon(10, (t, side) => {
        const fall = Math.max(0, (t - 0.52) / 0.48);
        const r = R + 2.7 - 8 * t;
        return polar(a + (j + side * 0.5) * 0.018, r, 2.28 - 3.7 * fall ** 2);
      });
      part(light, stream, [
        palette.water.foam,
        palette.water.shallow,
        palette.water.mid,
        palette.water.foam,
      ][Math.abs(j)], [0, 0, 0]);
      const size = 0.7 + Math.cos(j * 4 + i) * 0.27;
      part(spray, new THREE.IcosahedronGeometry(size), palette.water.foam,
        polar(a + 0.04 * j, R - 5.1 + 0.5 * Math.sin(j * 7), -0.75),
        i + j, [1.5, 1.2, 1]);
    }
  }

  const pool = new THREE.RingGeometry(0, R, 64, 22).rotateX(-Math.PI / 2);
  const p = pool.attributes.position;
  const colors: number[] = [];
  const deep = new THREE.Color(palette.water.deep);
  const surf = new THREE.Color(palette.water.shallow);
  const sun = new THREE.Color(PALETTE.portal.ribbon);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i));
    p.setY(i, poolHeight(r));
    c.lerpColors(deep, surf, THREE.MathUtils.smoothstep(r, 8, R));
    c.lerp(sun, 1 - THREE.MathUtils.smoothstep(r, 2, 8));
    colors.push(c.r, c.g, c.b);
  }
  pool.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));

  // Turning the entire batch slides the whitecaps inward over the bowl
  // without rebuilding any vertices.
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 4; j++) {
      const spiral = ribbon(56, (t, side) => {
        const r = (R - 1 - j * 1.4) * (1 - t) + 0.65;
        const width = (j === 0 ? 0.14 : 0.034) * Math.sin(Math.PI * t);
        const a = i * TAU / 6 + j * 0.22 + (1 - r / R) ** 2 * 5.6;
        return polar(a + side * width, r, poolHeight(r) + 0.1 + j * 0.045);
      });
      // The j = 0 band is the marigold light-ribbon — the "cassette
      // label" you dive through (§8); the rest are foam whitecaps.
      part(j === 0 ? ribbonBand : water, spiral, j === 0 ? PALETTE.portal.ribbon : j === 2 ? palette.water.shallow : palette.water.foam, [0, 0, 0]);
    }
  }

  return {
    stone: merged(stone),
    runes: merged(runes),
    ribbon: merged(ribbonBand),
    light: merged(light),
    water: merged(water),
    spray: merged(spray),
    pool,
  };
}

const stoneMat = createLowPolyMaterial({ vertexColors: true });
// §8: the ring is the marigold accent in every world — runes and the
// light-ribbon glow at 1.2, the one thing besides sun/moon/night-foam
// that clears the bloom threshold in all five hours.
const ringMat = createLowPolyMaterial({
  vertexColors: true,
  side: THREE.DoubleSide,
  emissive: PALETTE.portal.ribbon,
  emissiveIntensity: 1.2,
});
const glowMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  toneMapped: false,
  side: THREE.DoubleSide,
});

function merged(list: THREE.BufferGeometry[]) {
  const geo = mergeGeometries(list);
  if (!geo) throw new Error("portal merge failed");
  list.forEach((partGeo) => partGeo.dispose());
  return geo;
}

export function Portal() {
  const worldIndex = useGameStore((s) => s.worldIndex);
  const palette = resolveWorld(worldIndex).palette;
  const geo = useMemo(() => buildPortal(palette), [palette]);
  const current = useRef<THREE.Group>(null);
  const mist = useRef<THREE.Mesh>(null);
  const t = useRef(0);

  // The ring re-dresses with the active world (arc stone + pool water).
  useEffect(() => {
    return () => {
      geo.stone.dispose();
      geo.runes.dispose();
      geo.ribbon.dispose();
      geo.light.dispose();
      geo.water.dispose();
      geo.spray.dispose();
      geo.pool.dispose();
    };
  }, [geo]);

  useFrame((_, delta) => {
    if (useGameStore.getState().menuOpen) return;
    t.current += Math.min(delta, 1 / 20);
    if (current.current) current.current.rotation.y = t.current * 0.85;
    if (mist.current) {
      mist.current.position.y = 0.2 * Math.sin(t.current * 4);
      mist.current.rotation.y = 0.024 * Math.sin(t.current * 2.3);
    }
  });

  return (
    <group position={[RING.x, RING.y, RING.z]}>
      <mesh geometry={geo.stone} material={stoneMat} castShadow receiveShadow />
      <mesh geometry={geo.runes} material={ringMat} />
      <mesh geometry={geo.light} material={glowMat} />
      <mesh geometry={geo.pool} material={glowMat} />
      <group ref={current}>
        <mesh geometry={geo.water} material={glowMat} />
        <mesh geometry={geo.ribbon} material={ringMat} />
      </group>
      <mesh ref={mist} geometry={geo.spray}>
        <meshBasicMaterial vertexColors transparent opacity={0.75} depthWrite={false} />
      </mesh>
    </group>
  );
}
