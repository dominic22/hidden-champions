"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { useGameStore } from "@/lib/store";
import { resolveWorld } from "@/lib/worlds";

// Pause-gated jump clock. Commit waits until the cover is fully closed;
// reveal waits until flight has consumed respawn; end waits until the
// opening has cleared. Existing begin/commit/reveal/end calls stay intact.
const COVER_T = 0.48;
const COMMIT_T = 0.78;
const REVEAL_T = 1.72;
const OPEN_T = 0.55;
const { smoothstep } = THREE.MathUtils;

// Firstlight's veil — the haze uniforms' placeholder values before the
// first jump's per-frame write (the curtain starts fully transparent).
const VEIL0 = resolveWorld(0).palette.veil;
const SUN0 = resolveWorld(0).palette.lights.sun;

const hazeVertex = /* glsl */ `
  varying vec2 point;
  void main() {
    point = position.xy;
    gl_Position = vec4(point, 0.0, 1.0);
  }
`;

const hazeFragment = /* glsl */ `
  uniform float cover;
  uniform float open;
  uniform vec3 core;
  uniform vec3 sky;
  uniform vec3 rim;
  uniform vec3 sun;
  varying vec2 point;
  void main() {
    float d = length(point);
    vec3 light = mix(core, sky, smoothstep(0.05, 0.7, d));
    light = mix(light, rim, smoothstep(0.55, 1.35, d));
    float closeDelay = 0.5 * (1.0 - smoothstep(0.0, 1.15, d));
    float closed = smoothstep(closeDelay, closeDelay + 0.42, cover);
    float hole = open * 1.25;
    float parted = 1.0 - smoothstep(hole, hole + 0.28, d);
    // The parting gild: as the hole opens its rim catches the
    // destination world's sun — a warm ring painted on the curtain's
    // parted edge, brightest at the rim and melting outward into the
    // veil. The ring rides the curtain's own alpha (the inner half
    // dissolves with the parted edge), so the light reads as breaking
    // through, never as a bloom pass.
    float gild = smoothstep(hole - 0.04, hole + 0.16, d)
      * (1.0 - smoothstep(hole + 0.16, hole + 0.8, d));
    light += sun * (gild * open * 0.8);
    gl_FragColor = vec4(light, closed * (1.0 - parted));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** §8: the banks shade from the destination world's veil triple — rim
 *  underside → sky mid → core top-light — with the world's sun gilding
 *  the sunward band. */
function shadeCloud(
  y: number,
  radius: number,
  out: THREE.Color,
  veil: readonly [string, string, string],
  sun: THREE.Color,
) {
  const height = y / Math.max(0.001, radius);
  out.set(veil[2]).lerp(new THREE.Color(veil[1]), smoothstep(height, -0.9, 0.1));
  out.lerp(new THREE.Color(veil[0]), smoothstep(height, -0.05, 0.7));
  out.lerp(sun, 0.38 * (1 - smoothstep(radius, 0.35, 0.95)) * smoothstep(height, -0.45, 0.4));
}

function buildBank(
  layer: number,
  veil: readonly [string, string, string],
  sun: THREE.Color,
) {
  const pieces: THREE.BufferGeometry[] = [];
  const color = new THREE.Color();
  for (let lobe = 0; lobe < 16; lobe++) {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const a = lobe * 2.39996 + layer * 0.85;
    const ring = 0.42 + (lobe % 3) * 0.11;
    geo.scale(0.28 + (lobe % 4) * 0.03, 0.15 + (lobe % 5) * 0.018, 0.2);
    geo.translate(Math.cos(a) * ring, Math.sin(a * 1.6) * 0.22, (lobe % 4) * 0.03);
    const p = geo.attributes.position;
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      shadeCloud(p.getY(i), Math.hypot(p.getX(i), p.getY(i)), color, veil, sun);
      color.toArray(colors, i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    pieces.push(geo);
  }
  const merged = mergeGeometries(pieces);
  pieces.forEach((geo) => geo.dispose());
  if (!merged) throw new Error("cloud bank merge failed");
  return merged;
}

export function WorldJump() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const rig = useRef<THREE.Group>(null);
  const banks = useRef<(THREE.Mesh | null)[]>([]);
  const haze = useRef<THREE.ShaderMaterial>(null);
  const clock = useRef({ t: 0, openedAt: -1, committed: false, revealed: false });
  // The curtain is the hour hand (§8): banks tint from the destination
  // world's veil the moment the jump begins.
  const toWorld = useGameStore((s) => s.jump.toWorld);
  const veil = resolveWorld(toWorld).palette.veil;
  const sunTone = resolveWorld(toWorld).palette.lights.sun;
  const geos = useMemo(
    () => [0, 1, 2].map((layer) => buildBank(layer, veil, new THREE.Color(sunTone))),
    [veil, sunTone],
  );
  const hazeGeo = useMemo(() => new THREE.PlaneGeometry(2, 2), []);
  const cloudMats = useMemo(
    () =>
      geos.map(
        () =>
          new THREE.MeshBasicMaterial({
            vertexColors: true,
            fog: false,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            transparent: true,
          }),
      ),
    [geos],
  );

  useEffect(
    () => () => {
      geos.forEach((geo) => geo.dispose());
      hazeGeo.dispose();
      cloudMats.forEach((mat) => mat.dispose());
    },
    [cloudMats, geos, hazeGeo],
  );

  useFrame((_, delta) => {
    const store = useGameStore.getState();
    const group = rig.current;
    const material = haze.current;
    const c = clock.current;

    if (!store.jump.active) {
      c.t = 0;
      c.openedAt = -1;
      c.committed = false;
      c.revealed = false;
      if (material) material.uniforms.cover.value = 0;
      if (group) group.visible = false;
      return;
    }

    if (group) {
      group.visible = true;
      group.position.copy(camera.position);
      group.quaternion.copy(camera.quaternion);
    }

    if (!store.menuOpen) c.t += Math.min(delta, 1 / 20);
    const t = c.t;
    const closing = smoothstep(t, 0, COVER_T);
    const opening =
      c.revealed && c.openedAt >= 0 ? smoothstep(t, c.openedAt, c.openedAt + OPEN_T) : 0;
    const cover = c.revealed ? 1 - opening : closing;

    if (material) {
      const veilPalette = resolveWorld(store.jump.toWorld).palette;
      const [core, sky, rim] = veilPalette.veil;
      material.uniforms.cover.value = cover;
      material.uniforms.open.value = opening;
      material.uniforms.core.value.set(core);
      material.uniforms.sky.value.set(sky);
      material.uniforms.rim.value.set(rim);
      material.uniforms.sun.value.set(veilPalette.lights.sun);
    }

    const fov = camera instanceof THREE.PerspectiveCamera ? camera.fov : 55;
    const span = 2 * Math.tan(THREE.MathUtils.degToRad(fov) * 0.5);
    const aspect = size.width / Math.max(1, size.height);
    banks.current.forEach((mesh, i) => {
      if (!mesh) return;
      const local = t - i * 0.11;
      const travel = ((local * 7.4 + i * 2.2) % 8.4 + 8.4) % 8.4;
      const depth = 9.5 - travel;
      mesh.position.set(
        Math.sin(local * 1.3 + i) * 0.35 * (1 - opening),
        Math.cos(local * 0.85 + i) * 0.22 * (1 - opening),
        -depth,
      );
      mesh.rotation.z = local * 0.42 * (i % 2 === 0 ? 1 : -1);
      const fill = span * depth * (1.05 + opening * 0.55);
      mesh.scale.set(fill * aspect, fill, 1);
      const mat = cloudMats[i];
      mat.opacity = cover * (1 - opening * 0.92);
      mesh.visible = mat.opacity > 0.02;
    });

    if (store.menuOpen) return;

    if (!c.committed && t >= COMMIT_T && cover >= 0.999) {
      c.committed = true;
      store.commitWorldJump();
    }
    if (c.committed && !c.revealed && t >= REVEAL_T && !useGameStore.getState().jump.respawn) {
      c.revealed = true;
      c.openedAt = t;
      store.revealWorldJump();
    }
    if (c.revealed && t >= c.openedAt + OPEN_T && !useGameStore.getState().jump.respawn) {
      store.endWorldJump();
    }
  });

  return (
    <group ref={rig} visible={false}>
      <mesh geometry={hazeGeo} frustumCulled={false} renderOrder={20}>
        <shaderMaterial
          ref={haze}
          vertexShader={hazeVertex}
          fragmentShader={hazeFragment}
          transparent
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
          uniforms={{
            cover: { value: 0 },
            open: { value: 0 },
            core: { value: new THREE.Color(VEIL0[0]) },
            sky: { value: new THREE.Color(VEIL0[1]) },
            rim: { value: new THREE.Color(VEIL0[2]) },
            sun: { value: new THREE.Color(SUN0) },
          }}
        />
      </mesh>
      {geos.map((geo, i) => (
        <mesh
          key={i}
          ref={(node) => {
            banks.current[i] = node;
          }}
          geometry={geo}
          material={cloudMats[i]}
          frustumCulled={false}
          renderOrder={21}
        />
      ))}
    </group>
  );
}
