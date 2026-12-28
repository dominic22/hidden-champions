"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { playerTracking } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { type ResolvedWorld, WORLDS } from "@/lib/worlds";

// PAINTED DAY §3 · Moonwake's sky signature: the night world hangs
// a star field and one ringed planet — the anti-sun sky. Everything
// rides a single group anchored to the player (the sun disc's
// convention: 11 km out, 4 m quantized steps invisible at that
// range), so the signature stays consistent across the endless
// stream. The star sphere is one Points cloud (~480 dots, one draw
// call, zero per-frame work); the planet is a billboard disc with a
// tilted ring, both depth-testing against islands like the sun
// disc. Tints come from Moonwake's palette (single color truth):
// the disc is the world's pale moon stone (terrain.snow), the ring
// its bio-cyan bounce, the stars warm/lavender whites. Other
// worlds render nothing here — the daylight hours' dawn rays,
// cirrus streaks, mist ribbons and first-star shimmer live in the
// dome shader (scene.tsx SkyDome).
const PLANET_DIR = new THREE.Vector3(210, 118, 135).normalize();
const PLANET_DIST = 11000;
const PLANET_BACK = new THREE.Vector3().copy(PLANET_DIR).negate();
const FORWARD = new THREE.Vector3(0, 0, 1);
const STARS = 480;
const STAR_RADIUS = 30000;

const starTints = ["#ffffff", "#ffd9a8", "#cdb9ff", "#bfd4ff"];

function buildStarField(): THREE.BufferGeometry {
  const pos = new Float32Array(STARS * 3);
  const col = new Float32Array(STARS * 3);
  const tint = new THREE.Color();
  // Seeded (deterministic across loads — the scatter discipline).
  let a = 0x5eed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < STARS; i++) {
    // Upper hemisphere only (el > ~4°) — stars never hang below the
    // horizon haze band.
    const el = 0.07 + rand() * 0.9;
    const az = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - el * el);
    pos[i * 3] = Math.cos(az) * r * STAR_RADIUS;
    pos[i * 3 + 1] = el * STAR_RADIUS;
    pos[i * 3 + 2] = Math.sin(az) * r * STAR_RADIUS;
    tint.set(starTints[Math.floor(rand() * starTints.length)]);
    const gain = 0.55 + rand() * 0.45;
    col[i * 3] = tint.r * gain;
    col[i * 3 + 1] = tint.g * gain;
    col[i * 3 + 2] = tint.b * gain;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

const starGeometry = buildStarField();
const starMaterial = new THREE.PointsMaterial({
  size: 2.2,
  sizeAttenuation: false,
  vertexColors: true,
  transparent: true,
  opacity: 0.92,
  depthWrite: false,
  fog: false,
});

const planetDiscGeometry = new THREE.CircleGeometry(420, 40);
const planetRingGeometry = new THREE.RingGeometry(560, 850, 48);

export function SkySignature({ world }: { world: ResolvedWorld }) {
  const group = useRef<THREE.Group>(null);

  const slot = ((world.index % WORLDS.length) + WORLDS.length) % WORLDS.length;
  const enabled = slot === 4;

  // Moonwake's own palette dyes the planet (single color truth):
  // the disc is the pale moon stone, the ring the bio-cyan bounce.
  const discTint = useMemo(
    () => new THREE.Color(world.palette.terrain.snow),
    [world],
  );
  const ringTint = useMemo(
    () => new THREE.Color(world.palette.lights.bounce),
    [world],
  );

  useFrame(() => {
    const g = group.current;
    // Pure function of the player's position — freezing on pause
    // changes nothing, but the gate keeps the discipline.
    if (!g || !enabled || useGameStore.getState().menuOpen) return;
    g.position.copy(playerTracking.pos);
  });

  if (!enabled) return null;
  return (
    <group ref={group}>
      <points geometry={starGeometry} material={starMaterial} />
      {/* The ringed planet: a billboard disc facing back along its
          ray, with the ring tilted across it — planetrise-read at a
          glance from the spawn descent. */}
      <group
        position={PLANET_DIR.clone().multiplyScalar(PLANET_DIST)}
        quaternion={new THREE.Quaternion().setFromUnitVectors(
          FORWARD,
          PLANET_BACK,
        )}
      >
        <mesh geometry={planetDiscGeometry}>
          <meshBasicMaterial color={discTint} fog={false} />
        </mesh>
        <mesh geometry={planetRingGeometry} rotation={[0.42, 0, 0.18]}>
          <meshBasicMaterial
            color={ringTint}
            fog={false}
            transparent
            opacity={0.55}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}
