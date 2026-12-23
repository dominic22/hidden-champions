"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";

// Iteration-2 Crafted Wooden-Spar & Painted Skyfarer Glider (`03-gliding.png`,
// design §3.4 State 2):
// - 3.8 m swept wooden leading-edge spars, keel beam, dorsal kingpost mast with
//   upper reflex stays, diagonal cross-struts, 12 upper/lower rib battens &
//   brass ferrules
// - Stitched multi-panel cambered sailcloth with painted Skyfarer chevron-sun
//   insignia across the central cream panels, dark seam piping & gold trim
// - 4 undulating red-and-cream swallowtail streamers (wingtips + inner chevrons).

const SPAN = 3.8;
const HALF_SPAN = SPAN / 2;
const RIBS = 11;
const CHORD_STATIONS = 9;

const UP = new THREE.Vector3(0, 1, 0);

function wingY(u: number): number {
  const a = Math.abs(u);
  return 0.095 * Math.sin(Math.min(1, a / 0.55) * Math.PI * 0.5) - 0.34 * a * a;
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
  geo.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()),
  );
  geo.translate(
    (from.x + to.x) * 0.5,
    (from.y + to.y) * 0.5,
    (from.z + to.z) * 0.5,
  );
  return geo;
}

const C = {
  cream: new THREE.Color(PALETTE.character.canvas),
  creamShade: new THREE.Color("#e4d4b4"),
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
      0.09 * Math.sin(Math.PI * Math.pow(v, 0.78)) * (1 - 0.35 * Math.abs(u));
    return new THREE.Vector3(
      u * HALF_SPAN,
      wingY(u) + camber,
      leZ(u) - chord * v,
    );
  };

  const panels = RIBS - 1;
  const subSpan = 5;
  for (let p = 0; p < panels; p++) {
    const uStart = -1 + (2 * p) / panels;
    const uEnd = -1 + (2 * (p + 1)) / panels;
    const baseColor = PANEL_COLORS[p];

    for (let s = 0; s < subSpan; s++) {
      const f0 = s / subSpan;
      const f1 = (s + 1) / subSpan;
      const u0 = uStart + (uEnd - uStart) * f0;
      const u1 = uStart + (uEnd - uStart) * f1;
      const uMid = (u0 + u1) * 0.5;
      const absU = Math.abs(uMid);
      const sc0 = 0.088 * Math.sin(Math.PI * f0);
      const sc1 = 0.088 * Math.sin(Math.PI * f1);

      for (let j = 0; j < CHORD_STATIONS - 1; j++) {
        const v0 = j / (CHORD_STATIONS - 1);
        const v1 = (j + 1) / (CHORD_STATIONS - 1);
        const vMid = (v0 + v1) * 0.5;

        const a = sample(u0, v0, sc0);
        const b = sample(u1, v0, sc1);
        const c = sample(u0, v1, sc0);
        const d = sample(u1, v1, sc1);

        let col = baseColor;
        // Leading-edge reinforced sleeve
        if (j === 0) {
          col = p === 0 || p === panels - 1 ? C.teal : C.rust;
        } else if (j === CHORD_STATIONS - 2 && baseColor === C.cream) {
          // Gold trailing-edge trim band
          col = C.gold;
        } else if (baseColor === C.cream) {
          // Painted Skyfarer geometric chevron emblem across central canvas!
          const chevA = Math.abs(vMid - (0.28 + absU * 0.72));
          const chevB = Math.abs(vMid - (0.52 + absU * 0.62));
          if (absU < 0.52 && chevA < 0.068) {
            col = C.rust;
          } else if (absU < 0.44 && chevB < 0.055) {
            col = C.teal;
          } else if (s === 0 || s === subSpan - 1) {
            // Stitched rib-pocket seam shading
            col = C.creamShade;
          }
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

  const nose = new THREE.Vector3(0, wingY(0) + 0.016, leZ(0) + 0.045);
  const keelTail = new THREE.Vector3(
    0,
    wingY(0) + 0.012,
    leZ(0) - chordAt(0) - 0.15,
  );
  wood.push(beamBetween(nose, keelTail, 0.028, 0.019, 10));

  // Dorsal wooden kingpost mast + brass finial + upper reflex rigging cables!
  const kingBase = new THREE.Vector3(0, wingY(0) + 0.02, leZ(0) - 0.42);
  const kingTop = new THREE.Vector3(0, wingY(0) + 0.36, leZ(0) - 0.46);
  wood.push(beamBetween(kingBase, kingTop, 0.017, 0.012, 8));
  const kingCap = prep(new THREE.SphereGeometry(0.02, 8, 6));
  kingCap.translate(kingTop.x, kingTop.y, kingTop.z);
  brass.push(kingCap);
  rope.push(beamBetween(kingTop, nose, 0.0045, 0.0045, 5));
  rope.push(beamBetween(kingTop, keelTail, 0.0045, 0.0045, 5));

  const noseCone = prep(new THREE.ConeGeometry(0.04, 0.12, 10));
  noseCone.rotateX(Math.PI / 2);
  noseCone.translate(nose.x, nose.y, nose.z + 0.042);
  brass.push(noseCone);

  const tailCap = prep(new THREE.ConeGeometry(0.024, 0.08, 8));
  tailCap.rotateX(-Math.PI / 2);
  tailCap.translate(keelTail.x, keelTail.y, keelTail.z - 0.028);
  brass.push(tailCap);

  const sparSegs = 6;
  for (const side of [-1, 1] as const) {
    for (let s = 0; s < sparSegs; s++) {
      const u0 = (s / sparSegs) * side;
      const u1 = ((s + 1) / sparSegs) * side;
      const p0 = new THREE.Vector3(u0 * HALF_SPAN, wingY(u0) + 0.012, leZ(u0));
      const p1 = new THREE.Vector3(u1 * HALF_SPAN, wingY(u1) + 0.012, leZ(u1));
      const r0 = 0.029 - (s / sparSegs) * 0.011;
      const r1 = 0.029 - ((s + 1) / sparSegs) * 0.011;
      wood.push(beamBetween(p0, p1, r0, r1, 9));
      if (s > 0 && s < sparSegs) {
        const cuff = prep(new THREE.CylinderGeometry(r0 + 0.004, r0 + 0.004, 0.04, 8));
        cuff.rotateZ(Math.PI / 2);
        cuff.translate(p0.x, p0.y, p0.z);
        leather.push(cuff);
      }
    }

    const keelMid = new THREE.Vector3(0, wingY(0) - 0.02, leZ(0) - 0.56);
    const wingJoin = new THREE.Vector3(
      side * 0.56 * HALF_SPAN,
      wingY(0.56),
      leZ(0.56) - 0.04,
    );
    wood.push(beamBetween(keelMid, wingJoin, 0.021, 0.018, 8));
    // Upper kingpost reflex wires to both outer wings
    rope.push(
      beamBetween(
        kingTop,
        new THREE.Vector3(side * 0.62 * HALF_SPAN, wingY(0.62) + 0.02, leZ(0.62) - 0.08),
        0.0045,
        0.0045,
        5,
      ),
    );

    const lash = prep(new THREE.TorusGeometry(0.03, 0.009, 6, 12));
    lash.rotateY(Math.PI / 2);
    lash.translate(wingJoin.x, wingJoin.y, wingJoin.z);
    rope.push(lash);

    const tipPos = new THREE.Vector3(side * HALF_SPAN, wingY(1) + 0.01, leZ(1));
    const tipCap = prep(new THREE.SphereGeometry(0.026, 8, 6));
    tipCap.translate(tipPos.x, tipPos.y, tipPos.z);
    brass.push(tipCap);

    // 6 curved cambered wooden rib battens per wing visible on the top & underside!
    for (const ur of [0.18, 0.34, 0.5, 0.66, 0.8, 0.92]) {
      const u = side * ur;
      const cLen = chordAt(u);
      const bFront = new THREE.Vector3(u * HALF_SPAN, wingY(u) + 0.018, leZ(u));
      const bMid = new THREE.Vector3(
        u * HALF_SPAN,
        wingY(u) + 0.088 * (1 - 0.35 * ur),
        leZ(u) - cLen * 0.44,
      );
      const bBack = new THREE.Vector3(
        u * HALF_SPAN,
        wingY(u) + 0.01,
        leZ(u) - cLen - 0.025,
      );
      wood.push(beamBetween(bFront, bMid, 0.011, 0.009, 6));
      wood.push(beamBetween(bMid, bBack, 0.009, 0.006, 6));
    }

    const apex = new THREE.Vector3(side * 0.06, wingY(0) - 0.01, leZ(0) - 0.36);
    const barEnd = new THREE.Vector3(side * BAR_HALF_W, BAR_Y, BAR_Z);
    wood.push(beamBetween(apex, barEnd, 0.017, 0.017, 8));

    const pulley = prep(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 10));
    pulley.rotateZ(Math.PI / 2);
    pulley.translate(barEnd.x, barEnd.y + 0.03, barEnd.z);
    brass.push(pulley);

    const corner = prep(new THREE.SphereGeometry(0.023, 8, 6));
    corner.translate(barEnd.x, barEnd.y, barEnd.z);
    brass.push(corner);

    const grip = prep(new THREE.CylinderGeometry(0.023, 0.023, 0.1, 10));
    grip.rotateZ(Math.PI / 2);
    grip.translate(side * 0.195, BAR_Y, BAR_Z);
    leather.push(grip);

    const rigAnchors: Array<[number, number]> = [
      [0.34, 0.02],
      [0.64, -0.04],
      [0.9, -0.02],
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
      new THREE.Vector3(-BAR_HALF_W - 0.035, BAR_Y, BAR_Z),
      new THREE.Vector3(BAR_HALF_W + 0.035, BAR_Y, BAR_Z),
      0.018,
      0.018,
      10,
    ),
  );
  const noseLash = prep(new THREE.TorusGeometry(0.035, 0.009, 6, 12));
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
  const g = prep(new THREE.BoxGeometry(0.088, 0.01, 0.34));
  g.translate(0, 0, -0.17);
  return g;
})();
const streamerCreamSeg = (() => {
  const g = prep(new THREE.BoxGeometry(0.08, 0.01, 0.32));
  g.translate(0, 0, -0.16);
  return g;
})();
const streamerTailSeg = (() => {
  const a = prep(new THREE.ConeGeometry(0.023, 0.29, 5));
  a.rotateX(-Math.PI / 2);
  a.translate(-0.019, 0, -0.145);
  const b = prep(new THREE.ConeGeometry(0.023, 0.29, 5));
  b.rotateX(-Math.PI / 2);
  b.translate(0.019, 0, -0.145);
  const m = mergeGeometries([a, b]);
  if (!m) throw new Error("streamer tail merge failed");
  return m;
})();

const sailMat = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.86,
  metalness: 0.01,
  side: THREE.DoubleSide,
});
const woodMat = createLowPolyMaterial({
  color: PALETTE.character.sparWood,
  roughness: 0.88,
  metalness: 0.02,
});
const ropeMat = createLowPolyMaterial({
  color: PALETTE.character.rope,
  roughness: 0.9,
  metalness: 0.01,
});
const brassMat = createLowPolyMaterial({
  color: PALETTE.character.brass,
  roughness: 0.45,
  metalness: 0.35,
});
const leatherMat = createLowPolyMaterial({
  color: PALETTE.character.boots,
  roughness: 0.78,
  metalness: 0.03,
});
const rustMat = createLowPolyMaterial({
  color: PALETTE.character.featherRust,
  roughness: 0.85,
  metalness: 0.01,
  side: THREE.DoubleSide,
});
const creamMat = createLowPolyMaterial({
  color: PALETTE.character.canvas,
  roughness: 0.86,
  metalness: 0.01,
  side: THREE.DoubleSide,
});

function WingtipStreamer({
  uPos,
  scale = 1,
  phaseOffset = 0,
}: {
  uPos: number;
  scale?: number;
  phaseOffset?: number;
}) {
  const s1 = useRef<THREE.Group>(null);
  const s2 = useRef<THREE.Group>(null);
  const s3 = useRef<THREE.Group>(null);
  const s4 = useRef<THREE.Group>(null);
  const tRef = useRef(phaseOffset);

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

  const au = Math.abs(uPos);
  const tipX = uPos * HALF_SPAN;
  const tipY = wingY(au);
  const tipZ = leZ(au) - chordAt(au) * 0.92;

  return (
    <group ref={s1} position={[tipX, tipY, tipZ]} scale={scale}>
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
      <WingtipStreamer uPos={-0.96} phaseOffset={0} />
      <WingtipStreamer uPos={0.96} phaseOffset={1.7} />
      <WingtipStreamer uPos={-0.5} scale={0.68} phaseOffset={0.9} />
      <WingtipStreamer uPos={0.5} scale={0.68} phaseOffset={2.5} />
    </group>
  );
}
