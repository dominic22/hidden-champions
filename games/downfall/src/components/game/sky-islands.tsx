"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { gradientMap, PALETTE } from "@/lib/palette";
import { SKY_ISLANDS, WALKABLE_RECTS } from "@/lib/sky-islands";

// The floating sky islands (design rev 2 §4.2): four sanctuaries between
// y = 166 and 344 m — turf decks on faceted inverted-cone crags, with the
// Sanctum's launch plank (the freefall spawn steps off its tip), the
// Spire's windmill and sky-waterfall, the Overlook's rope sky-bridge to a
// satellite crag, and the Cove's windsock. Construction follows the
// canopy/props pattern: every static part is a flat-faceted primitive,
// painted with one vertex color, merged per bucket (toon / glow / sheer)
// — 4 draw calls for the whole archipelago. The windmill sail is the one
// moving piece (rotation writes on the frame clock, the clouds' drift
// rule: cosmetic motion, keeps running during pause).

type Vec3 = [number, number, number];

// sRGB hexes convert through THREE.Color (linear working space, design
// §0) — vertex color attributes hold linear values.
const C = {
  turf: PALETTE.terrain.meadow,
  crag: PALETTE.terrain.cliffSlate,
  stone: PALETTE.landmarks.bastionStone,
  timber: PALETTE.landmarks.timber,
  brass: PALETTE.character.brass,
  canvas: PALETTE.character.canvas,
  rust: PALETTE.character.featherRust,
  trunk: PALETTE.landmarks.trunk,
  ochre: PALETTE.landmarks.treeOchre,
  rope: PALETTE.character.rope,
  ember: PALETTE.landmarks.ember,
  water: PALETTE.waterShallow,
  mist: PALETTE.landmarks.cloudWhite,
} as const;

/** Flat-facet (non-indexed), transform, paint, and file the part. */
function part(
  bucket: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  hex: string,
  pos: Vec3,
  rot?: Vec3,
): void {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  if (rot) {
    if (rot[0]) flat.rotateX(rot[0]);
    if (rot[1]) flat.rotateY(rot[1]);
    if (rot[2]) flat.rotateZ(rot[2]);
  }
  flat.translate(pos[0], pos[1], pos[2]);
  const c = new THREE.Color(hex);
  const n = flat.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  bucket.push(flat);
}

const UP = new THREE.Vector3(0, 1, 0);

/** A thin cylinder between two points (rope bridge cables, struts). */
function beam(
  bucket: THREE.BufferGeometry[],
  from: Vec3,
  to: Vec3,
  radius: number,
  hex: string,
): void {
  const dir = new THREE.Vector3(
    to[0] - from[0],
    to[1] - from[1],
    to[2] - from[2],
  );
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 5);
  geo.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()),
  );
  part(bucket, geo, hex, [
    (from[0] + to[0]) / 2,
    (from[1] + to[1]) / 2,
    (from[2] + to[2]) / 2,
  ]);
}

/** A glowing brass brazier (§4.2): stem, bowl, ember coals. */
function brazier(
  bucket: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  x: number,
  top: number,
  z: number,
): void {
  part(bucket, new THREE.CylinderGeometry(0.12, 0.18, 1.1, 6), C.brass, [
    x,
    top + 0.55,
    z,
  ]);
  part(bucket, new THREE.CylinderGeometry(0.55, 0.32, 0.42, 7), C.brass, [
    x,
    top + 1.3,
    z,
  ]);
  part(glow, new THREE.IcosahedronGeometry(0.3, 0), C.ember, [
    x,
    top + 1.5,
    z,
  ]);
}

function buildIslands(): {
  toon: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  sheer: THREE.BufferGeometry;
  blades: THREE.BufferGeometry;
} {
  const toon: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const sheer: THREE.BufferGeometry[] = [];

  for (const { center: [cx, top, cz], size, depth } of SKY_ISLANDS) {
    const half = size / 2;
    // Turf deck: walkable top face exactly at `top`.
    part(toon, new THREE.BoxGeometry(size, 1, size), C.turf, [
      cx,
      top - 0.5,
      cz,
    ]);
    // Faceted inverted-cone crag underside, base flush under the deck.
    part(
      toon,
      new THREE.ConeGeometry(size * 0.52, depth, 7),
      C.crag,
      [cx, top - 1 - depth / 2, cz],
      [Math.PI, 0, 0],
    );

    if (cx === 0 && cz === -26) {
      // --- Sky-Arch Sanctum (§4.2.1, the spawn island) ---
      // Ancient pale-stone archway, 8.5 m tall, at the deck's far side.
      part(toon, new THREE.BoxGeometry(1.1, 7.5, 1.4), C.stone, [
        -2.4,
        top + 3.75,
        cz - 5.5,
      ]);
      part(toon, new THREE.BoxGeometry(1.1, 7.5, 1.4), C.stone, [
        2.4,
        top + 3.75,
        cz - 5.5,
      ]);
      part(toon, new THREE.BoxGeometry(6.4, 1.0, 1.5), C.stone, [
        0,
        top + 8.0,
        cz - 5.5,
      ]);
      brazier(toon, glow, -5.5, top, cz - 4);
      // 13 m cantilevered timber launch plank reaching (0, 344, -13) —
      // the rev-2 spawn (0, 342, -10) steps off its tip.
      part(toon, new THREE.BoxGeometry(3, 0.3, 13), C.timber, [
        0,
        top - 0.15,
        cz + 6.5,
      ]);
      part(toon, new THREE.BoxGeometry(0.22, 3.4, 0.22), C.timber, [
        -1.1,
        top - 0.8,
        cz + 9.5,
      ], [-0.7, 0, 0]);
      part(toon, new THREE.BoxGeometry(0.22, 3.4, 0.22), C.timber, [
        1.1,
        top - 0.8,
        cz + 9.5,
      ], [-0.7, 0, 0]);
      // Twin rust-and-gold wind-banners at the plank tip.
      for (const side of [-1, 1]) {
        part(toon, new THREE.BoxGeometry(0.12, 2.8, 0.12), C.timber, [
          side * 1.6,
          top + 1.4,
          cz + 12.8,
        ]);
        part(toon, new THREE.BoxGeometry(1.0, 0.1, 0.1), C.timber, [
          side * 1.6,
          top + 2.7,
          cz + 12.8,
        ]);
        part(toon, new THREE.BoxGeometry(0.85, 1.6, 0.05), C.rust, [
          side * 1.6,
          top + 1.9,
          cz + 12.8,
        ]);
        part(toon, new THREE.BoxGeometry(0.85, 0.16, 0.06), C.brass, [
          side * 1.6,
          top + 1.15,
          cz + 12.8,
        ]);
      }
    }

    if (cx === -54 && cz === 42) {
      // --- West Cloud Spire & Skyfall (§4.2.2) ---
      part(toon, new THREE.CylinderGeometry(2.6, 3.1, 2.6, 8), C.stone, [
        -56.5,
        top + 1.3,
        44.5,
      ]);
      part(toon, new THREE.CylinderGeometry(2.0, 2.4, 2.2, 8), C.stone, [
        -56.5,
        top + 3.7,
        44.5,
      ]);
      part(toon, new THREE.CylinderGeometry(1.1, 1.4, 1.2, 8), C.stone, [
        -56.5,
        top + 5.4,
        44.5,
      ]);
      // Ochre clump tree.
      part(toon, new THREE.CylinderGeometry(0.2, 0.28, 2.2, 6), C.trunk, [
        -50.5,
        top + 1.1,
        38,
      ]);
      part(toon, new THREE.IcosahedronGeometry(1.1, 0), C.ochre, [
        -50.5,
        top + 3.0,
        38,
      ]);
      part(toon, new THREE.IcosahedronGeometry(0.8, 0), C.ochre, [
        -51.4,
        top + 2.4,
        38.6,
      ]);
      part(toon, new THREE.IcosahedronGeometry(0.7, 0), C.ochre, [
        -49.7,
        top + 2.5,
        37.3,
      ]);
      // Rustic timber windmill tower (the sails spin separately).
      part(toon, new THREE.CylinderGeometry(0.8, 1.1, 3.4, 7), C.timber, [
        -50.5,
        top + 1.7,
        46.5,
      ]);
      part(toon, new THREE.IcosahedronGeometry(0.2, 0), C.brass, [
        -50.5,
        top + 3.9,
        46.5,
      ]);
      // Narrow sky-waterfall spilling off the east lip into mist.
      part(toon, new THREE.BoxGeometry(1.6, 0.7, 2.6), C.stone, [
        -47.4,
        top - 0.4,
        42,
      ]);
      part(sheer, new THREE.BoxGeometry(0.7, 34, 1.7), C.water, [
        -47.8,
        top - 18.5,
        42,
      ]);
      part(sheer, new THREE.IcosahedronGeometry(2.4, 0), C.mist, [
        -47.8,
        top - 36,
        42,
      ]);
      // Wooden jump ramp off the south edge.
      part(toon, new THREE.BoxGeometry(2.5, 0.3, 6), C.timber, [
        -54,
        top - 0.15,
        51,
      ]);
    }

    if (cx === 50 && cz === 108) {
      // --- Bridge Overlook Isle (§4.2.3) ---
      part(toon, new THREE.BoxGeometry(2.6, 1.1, 2.6), C.stone, [
        52.5,
        top + 0.55,
        104.5,
      ]);
      part(toon, new THREE.CylinderGeometry(0.42, 0.5, 1.5, 7), C.stone, [
        54.2,
        top + 0.75,
        103.2,
      ]);
      part(toon, new THREE.IcosahedronGeometry(0.6, 0), C.stone, [
        53.4,
        top + 0.3,
        102.4,
      ]);
      brazier(toon, glow, 46.5, top, 104.8);
      // Satellite crag with its own turf cap.
      part(
        toon,
        new THREE.ConeGeometry(4.6, 11, 6),
        C.crag,
        [64, 201.5, 117],
        [Math.PI, 0, 0],
      );
      part(toon, new THREE.CylinderGeometry(4.0, 4.5, 0.8, 6), C.turf, [
        64,
        207.4,
        117,
      ]);
      // High rope sky-bridge: posts, sagging planks, twin rope rails.
      const a: Vec3 = [57.8, top + 0.1, 110.3];
      const b: Vec3 = [63.6, 207.9, 116.6];
      part(toon, new THREE.BoxGeometry(0.14, 1.1, 0.14), C.timber, [
        a[0],
        top + 0.55,
        a[2],
      ]);
      part(toon, new THREE.BoxGeometry(0.14, 1.1, 0.14), C.timber, [
        b[0],
        208.45,
        b[2],
      ]);
      const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      for (let i = 0; i < 6; i++) {
        const t = 0.1 + (0.8 * i) / 5;
        const sag = 1.1 * Math.sin(Math.PI * t);
        part(
          toon,
          new THREE.BoxGeometry(0.95, 0.09, 0.4),
          C.timber,
          [
            a[0] + (b[0] - a[0]) * t,
            a[1] + (b[1] - a[1]) * t - sag,
            a[2] + (b[2] - a[2]) * t,
          ],
          [0, yaw, 0],
        );
      }
      for (const side of [1, -1]) {
        // Rope rails offset across the walk direction.
        const off: Vec3 = [
          Math.cos(yaw) * 0.55 * side,
          0,
          -Math.sin(yaw) * 0.55 * side,
        ];
        beam(
          toon,
          [a[0] + off[0], top + 1.1, a[2] + off[2]],
          [b[0] + off[0], 209.0, b[2] + off[2]],
          0.03,
          C.rope,
        );
      }
      // Launch plank aimed south down the river canyon.
      part(toon, new THREE.BoxGeometry(2.5, 0.3, 8.5), C.timber, [
        50,
        top - 0.15,
        118.75,
      ]);
    }

    if (cx === -28 && cz === 174) {
      // --- Cove Leap Crag (§4.2.4) ---
      part(toon, new THREE.CylinderGeometry(0.07, 0.09, 3.0, 5), C.timber, [
        -28,
        top + 1.5,
        174,
      ]);
      // Fluttering cloth windsock, apex streaming east toward the cove.
      part(
        toon,
        new THREE.ConeGeometry(0.34, 1.5, 6),
        C.rust,
        [-27.25, top + 2.9, 174],
        [0, 0, -Math.PI / 2],
      );
      part(toon, new THREE.IcosahedronGeometry(0.85, 0), C.stone, [
        -31.2,
        top + 0.35,
        171.2,
      ]);
    }
  }

  // Windmill sails: a 4-blade canvas cross, merged — one rotating mesh.
  const bladeParts: THREE.BufferGeometry[] = [];
  part(bladeParts, new THREE.BoxGeometry(0.42, 3.0, 0.07), C.canvas, [0, 0, 0]);
  part(bladeParts, new THREE.BoxGeometry(3.0, 0.42, 0.07), C.canvas, [0, 0, 0]);

  const merged = (bucket: THREE.BufferGeometry[]) => {
    const out = mergeGeometries(bucket);
    if (!out) throw new Error("sky islands failed to merge");
    out.computeVertexNormals();
    return out;
  };
  return {
    toon: merged(toon),
    glow: merged(glow),
    sheer: merged(sheer),
    blades: merged(bladeParts),
  };
}

// Module-scope materials, created once and shared (§2.9 ramp). The sheer
// bucket (sky-waterfall, mist) writes no depth so the haze reads through.
const toonMat = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
});
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const sheerMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.8,
  depthWrite: false,
});

export function SkyIslands() {
  const geo = useMemo(() => buildIslands(), []);
  const sails = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (sails.current) {
      sails.current.rotation.z += Math.min(delta, 1 / 20) * 1.4;
    }
  });

  return (
    <group>
      <mesh geometry={geo.toon} material={toonMat} />
      <mesh geometry={geo.glow} material={glowMat} />
      <mesh geometry={geo.sheer} material={sheerMat} />
      {/* The windmill sails: the islands' one moving piece. */}
      <group ref={sails} position={[-50.5, 269.9, 46.85]}>
        <mesh geometry={geo.blades} material={toonMat} />
      </group>
      {/* Walkable decks: fixed cuboids whose TOP face is the deck
          surface — the grounded character walks them, and the analytic
          surfaceHeight (lib) agrees to the metre. Visual-only parts
          (crag undersides, archway, rope bridge) get no colliders:
          airborne flight is authored math and lands analytically. */}
      <RigidBody type="fixed" colliders={false}>
        {WALKABLE_RECTS.map((r, i) => (
          <CuboidCollider
            key={i}
            args={[(r.x1 - r.x0) / 2, 2, (r.z1 - r.z0) / 2]}
            position={[
              (r.x0 + r.x1) / 2,
              r.top - 2,
              (r.z0 + r.z1) / 2,
            ]}
          />
        ))}
      </RigidBody>
    </group>
  );
}
