"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { gradientMap, PALETTE } from "@/lib/palette";

// Crafted Wooden-Spar & Stitched Multi-Panel Glider (`03-gliding.png`,
// design §3.4 State 2):
// - 3.8 m swept wooden leading-edge spars with gull dihedral, central keel
//   beam, diagonal cross-struts, 8 slender wooden sail battens & bronze caps
// - Hemp rope lashings & 10 rigging cords down to a wooden trapeze crossbar
//   with leather hand grips at (±0.195, -0.76, -0.04) matching CANOPY_MOUNT
//   (0, 1.42, 0.22) and the Skyfarer's raised hands
// - 10-panel cambered & curved-scallop sailcloth wing in cream (#f2e5cb),
//   rust-crimson (#c84b39) leading sleeve + chevrons, deep sea-teal (#1f6670)
//   tips, and gold stitched seam strips (#d19b3e)
// - Twin 4-segment articulated red-and-cream swallowtail streamers.

const SPAN = 3.8;
const HALF_SPAN = SPAN / 2;
const RIBS = 11;
const CHORD_STATIONS = 6;

const UP = new THREE.Vector3(0, 1, 0);

function wingY(u: number): number {
  const a = Math.abs(u);
  return 0.09 * Math.sin(Math.min(1, a / 0.55) * Math.PI * 0.5) - 0.34 * a * a;
}

function leZ(u: number): number {
  const a = Math.abs(u);
  return 0.44 - 0.5 * Math.pow(a, 1.12);
}

function chordAt(u: number): number {
  const a = Math.abs(u);
  return 1.08 - 0.6 * Math.pow(a, 1.15);
}

function prep(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.deleteAttribute("uv");
  return g;
}

function beamBetween(
  from: THREE.Vector3,
  to: THREE.Vector3,
  rFrom: number,
  rTo: number,
  radial = 8,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const geo = prep(new THREE.CylinderGeometry(rTo, rFrom, len, radial));
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()));
  geo.translate(
    (from.x + to.x) * 0.5,
    (from.y + to.y) * 0.5,
    (from.z + to.z) * 0.5,
  );
  return geo;
}

const C = {
  cream: new THREE.Color(PALETTE.character.canvas),
  rust: new THREE.Color(PALETTE.character.featherRust),
  teal: new THREE.Color(PALETTE.character.featherTeal),
  gold: new THREE.Color(PALETTE.character.brass),
};

const PANEL_COLORS: THREE.Color[] = [
  C.teal,
  C.rust,
  C.cream,
  C.cream,
  C.cream,
  C.cream,
  C.cream,
  C.cream,
  C.rust,
  C.teal,
];

function buildSailGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];

  const sample = (u: number, v: number, scallopDepth: number): THREE.Vector3 => {
    const chord = chordAt(u) - scallopDepth * v * v;
    const camber =
      0.085 * Math.sin(Math.PI * Math.pow(v, 0.78)) * (1 - 0.35 * Math.abs(u));
    return new THREE.Vector3(
      u * HALF_SPAN,
      wingY(u) + camber,
      leZ(u) - chord * v,
    );
  };

  const panels = RIBS - 1;
  const subSpan = 3;
  for (let p = 0; p < panels; p++) {
    const uStart = -1 + (2 * p) / panels;
    const uEnd = -1 + (2 * (p + 1)) / panels;
    const baseColor = PANEL_COLORS[p];

    for (let s = 0; s < subSpan; s++) {
      const f0 = s / subSpan;
      const f1 = (s + 1) / subSpan;
      const u0 = uStart + (uEnd - uStart) * f0;
      const u1 = uStart + (uEnd - uStart) * f1;
      const sc0 = 0.085 * Math.sin(Math.PI * f0);
      const sc1 = 0.085 * Math.sin(Math.PI * f1);

      for (let j = 0; j < CHORD_STATIONS - 1; j++) {
        const v0 = j / (CHORD_STATIONS - 1);
        const v1 = (j + 1) / (CHORD_STATIONS - 1);

        const a = sample(u0, v0, sc0);
        const b = sample(u1, v0, sc1);
        const c = sample(u0, v1, sc0);
        const d = sample(u1, v1, sc1);

        let col = baseColor;
        if (j === 0) {
          col = p === 0 || p === panels - 1 ? C.teal : C.rust;
        } else if (j === CHORD_STATIONS - 2 && baseColor === C.cream) {
          col = C.gold;
        }

        positions.push(
          a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z,
          a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z,
        );
        for (let k = 0; k < 6; k++) {
          colors.push(col.r, col.g, col.b);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

const BAR_Y = -0.76;
const BAR_Z = -0.04;
const BAR_HALF_W = 0.26;

function buildFrameGeometries(): {
  wood: THREE.BufferGeometry;
  rope: THREE.BufferGeometry;
  brass: THREE.BufferGeometry;
  leather: THREE.BufferGeometry;
} {
  const wood: THREE.BufferGeometry[] = [];
  const rope: THREE.BufferGeometry[] = [];
  const brass: THREE.BufferGeometry[] = [];
  const leather: THREE.BufferGeometry[] = [];

  const nose = new THREE.Vector3(0, wingY(0) + 0.015, leZ(0) + 0.04);
  const keelTail = new THREE.Vector3(
    0,
    wingY(0) + 0.01,
    leZ(0) - chordAt(0) - 0.14,
  );

  wood.push(beamBetween(nose, keelTail, 0.026, 0.018, 10));

  const noseCone = prep(new THREE.ConeGeometry(0.038, 0.11, 10));
  noseCone.rotateX(Math.PI / 2);
  noseCone.translate(nose.x, nose.y, nose.z + 0.04);
  brass.push(noseCone);

  const tailCap = prep(new THREE.ConeGeometry(0.022, 0.07, 8));
  tailCap.rotateX(-Math.PI / 2);
  tailCap.translate(keelTail.x, keelTail.y, keelTail.z - 0.025);
  brass.push(tailCap);

  const sparSegs = 5;
  for (const side of [-1, 1] as const) {
    for (let s = 0; s < sparSegs; s++) {
      const u0 = (s / sparSegs) * side;
      const u1 = ((s + 1) / sparSegs) * side;
      const p0 = new THREE.Vector3(u0 * HALF_SPAN, wingY(u0) + 0.012, leZ(u0));
      const p1 = new THREE.Vector3(u1 * HALF_SPAN, wingY(u1) + 0.012, leZ(u1));
      const r0 = 0.028 - (s / sparSegs) * 0.01;
      const r1 = 0.028 - ((s + 1) / sparSegs) * 0.01;
      wood.push(beamBetween(p0, p1, r0, r1, 9));
    }

    const keelMid = new THREE.Vector3(0, wingY(0) - 0.02, leZ(0) - 0.56);
    const wingJoin = new THREE.Vector3(
      side * 0.55 * HALF_SPAN,
      wingY(0.55),
      leZ(0.55) - 0.04,
    );
    wood.push(beamBetween(keelMid, wingJoin, 0.02, 0.018, 8));

    const lash = prep(new THREE.TorusGeometry(0.029, 0.008, 6, 12));
    lash.rotateY(Math.PI / 2);
    lash.translate(wingJoin.x, wingJoin.y, wingJoin.z);
    rope.push(lash);

    const tipPos = new THREE.Vector3(side * HALF_SPAN, wingY(1) + 0.01, leZ(1));
    const tipCap = prep(new THREE.SphereGeometry(0.024, 8, 6));
    tipCap.translate(tipPos.x, tipPos.y, tipPos.z);
    brass.push(tipCap);

    for (const ur of [0.2, 0.4, 0.6, 0.8]) {
      const u = side * ur;
      const bFront = new THREE.Vector3(u * HALF_SPAN, wingY(u) + 0.014, leZ(u));
      const bBack = new THREE.Vector3(
        u * HALF_SPAN,
        wingY(u) + 0.008,
        leZ(u) - chordAt(u) - 0.02,
      );
      wood.push(beamBetween(bFront, bBack, 0.01, 0.006, 6));
    }

    const apex = new THREE.Vector3(side * 0.06, wingY(0) - 0.01, leZ(0) - 0.36);
    const barEnd = new THREE.Vector3(side * BAR_HALF_W, BAR_Y, BAR_Z);
    wood.push(beamBetween(apex, barEnd, 0.016, 0.016, 8));

    const corner = prep(new THREE.SphereGeometry(0.022, 8, 6));
    corner.translate(barEnd.x, barEnd.y, barEnd.z);
    brass.push(corner);

    const grip = prep(new THREE.CylinderGeometry(0.022, 0.022, 0.095, 10));
    grip.rotateZ(Math.PI / 2);
    grip.translate(side * 0.195, BAR_Y, BAR_Z);
    leather.push(grip);

    const rigAnchors: Array<[number, number]> = [
      [0.35, 0.02],
      [0.68, -0.04],
      [0.92, -0.02],
    ];
    for (const [ua, zOff] of rigAnchors) {
      const u = side * ua;
      const anchor = new THREE.Vector3(
        u * HALF_SPAN,
        wingY(u) - 0.01,
        leZ(u) + zOff,
      );
      rope.push(beamBetween(barEnd, anchor, 0.0055, 0.0055, 5));
    }
    rope.push(beamBetween(barEnd, nose, 0.005, 0.005, 5));
    rope.push(beamBetween(barEnd, keelTail, 0.005, 0.005, 5));
  }

  wood.push(
    beamBetween(
      new THREE.Vector3(-BAR_HALF_W - 0.03, BAR_Y, BAR_Z),
      new THREE.Vector3(BAR_HALF_W + 0.03, BAR_Y, BAR_Z),
      0.017,
      0.017,
      10,
    ),
  );
  const noseLash = prep(new THREE.TorusGeometry(0.034, 0.009, 6, 12));
  noseLash.translate(0, wingY(0) + 0.012, leZ(0) - 0.01);
  rope.push(noseLash);

  const mustMerge = (arr: THREE.BufferGeometry[]) => {
    const m = mergeGeometries(arr);
    if (!m) throw new Error("glider frame merge failed");
    return m;
  };

  return {
    wood: mustMerge(wood),
    rope: mustMerge(rope),
    brass: mustMerge(brass),
    leather: mustMerge(leather),
  };
}

const streamerRustSeg = (() => {
  const g = prep(new THREE.BoxGeometry(0.086, 0.01, 0.34));
  g.translate(0, 0, -0.17);
  return g;
})();
const streamerCreamSeg = (() => {
  const g = prep(new THREE.BoxGeometry(0.078, 0.01, 0.32));
  g.translate(0, 0, -0.16);
  return g;
})();
const streamerTailSeg = (() => {
  const a = prep(new THREE.ConeGeometry(0.022, 0.28, 5));
  a.rotateX(-Math.PI / 2);
  a.translate(-0.018, 0, -0.14);
  const b = prep(new THREE.ConeGeometry(0.022, 0.28, 5));
  b.rotateX(-Math.PI / 2);
  b.translate(0.018, 0, -0.14);
  const m = mergeGeometries([a, b]);
  if (!m) throw new Error("streamer tail merge failed");
  return m;
})();

const sailMat = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
  side: THREE.DoubleSide,
});
const woodMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.sparWood,
  gradientMap,
});
const ropeMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.rope,
  gradientMap,
});
const brassMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.brass,
  gradientMap,
});
const leatherMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.boots,
  gradientMap,
});
const rustMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.featherRust,
  gradientMap,
  side: THREE.DoubleSide,
});
const creamMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.canvas,
  gradientMap,
  side: THREE.DoubleSide,
});

function WingtipStreamer({ side }: { side: -1 | 1 }) {
  const s1 = useRef<THREE.Group>(null);
  const s2 = useRef<THREE.Group>(null);
  const s3 = useRef<THREE.Group>(null);
  const s4 = useRef<THREE.Group>(null);
  const tRef = useRef(side === 1 ? 0 : 1.7);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    tRef.current += dt;
    const t = tRef.current;
    if (s1.current) {
      s1.current.rotation.x = -0.12 + Math.sin(t * 5.2) * 0.11;
      s1.current.rotation.y = Math.cos(t * 4.1) * 0.08;
    }
    if (s2.current) {
      s2.current.rotation.x = Math.sin(t * 5.2 - 0.85) * 0.14;
      s2.current.rotation.y = Math.cos(t * 4.1 - 0.85) * 0.1;
    }
    if (s3.current) {
      s3.current.rotation.x = Math.sin(t * 5.2 - 1.7) * 0.16;
      s3.current.rotation.y = Math.cos(t * 4.1 - 1.7) * 0.12;
    }
    if (s4.current) {
      s4.current.rotation.x = Math.sin(t * 5.2 - 2.55) * 0.18;
    }
  });

  const tipX = side * 0.96 * HALF_SPAN;
  const tipY = wingY(0.96);
  const tipZ = leZ(0.96) - chordAt(0.96) * 0.85;

  return (
    <group ref={s1} position={[tipX, tipY, tipZ]}>
      <mesh geometry={streamerRustSeg} material={rustMat} castShadow />
      <group ref={s2} position={[0, 0, -0.33]}>
        <mesh geometry={streamerCreamSeg} material={creamMat} castShadow />
        <group ref={s3} position={[0, 0, -0.31]}>
          <mesh geometry={streamerRustSeg} material={rustMat} castShadow />
          <group ref={s4} position={[0, 0, -0.33]}>
            <mesh geometry={streamerTailSeg} material={creamMat} />
          </group>
        </group>
      </group>
    </group>
  );
}

export function Canopy() {
  const sail = useMemo(() => buildSailGeometry(), []);
  const frame = useMemo(() => buildFrameGeometries(), []);

  return (
    <group>
      <mesh geometry={sail} material={sailMat} castShadow receiveShadow />
      <mesh geometry={frame.wood} material={woodMat} castShadow />
      <mesh geometry={frame.rope} material={ropeMat} />
      <mesh geometry={frame.brass} material={brassMat} castShadow />
      <mesh geometry={frame.leather} material={leatherMat} />
      <WingtipStreamer side={-1} />
      <WingtipStreamer side={1} />
    </group>
  );
}
