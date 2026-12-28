"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { playerTracking } from "@/lib/player";
import { gustAt, uWindTime } from "./props";

// PAINTED DAY §7 · the Skyfarer's glider (`03-gliding.png`, design
// §3.4 State 2): the crafted wooden-spar frame stays — 3.8 m swept
// leading-edge spars, keel beam, dorsal kingpost mast with upper
// reflex stays, diagonal cross-struts, 12 upper/lower rib battens
// & brass ferrules — under a stitched multi-panel cambered
// sailcloth re-dressed as §7's paper-canvas cells: a marigold trim
// band on the outer cells, slate cell seams, leading-edge sleeve &
// trailing-edge band, rope suspension lines. A light sail against
// deep domes and pale horizons alike. 4 undulating
// marigold-and-paper swallowtail streamers (wingtips + mid-span).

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

// PAINTED DAY §7 · the sail's wardrobe: paper-canvas cells, the
// marigold trim band (featherRust is the wardrobe's marigold) on
// the outer cells, and the wardrobe slate for every seam & band.
const C = {
  cream: new THREE.Color(PALETTE.character.canvas),
  slate: new THREE.Color(PALETTE.character.sailSeam),
  rust: new THREE.Color(PALETTE.character.featherRust),
};

const PANEL_COLORS: THREE.Color[] = [
  C.rust,
  C.cream,
  C.cream,
  C.cream,
  C.cream,
  C.cream,
  C.cream,
  C.cream,
  C.cream,
  C.rust,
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
      const sc0 = 0.088 * Math.sin(Math.PI * f0);
      const sc1 = 0.088 * Math.sin(Math.PI * f1);

      for (let j = 0; j < CHORD_STATIONS - 1; j++) {
        const v0 = j / (CHORD_STATIONS - 1);
        const v1 = (j + 1) / (CHORD_STATIONS - 1);

        const a = sample(u0, v0, sc0);
        const b = sample(u1, v0, sc1);
        const c = sample(u0, v1, sc0);
        const d = sample(u1, v1, sc1);

        let col = baseColor;
        // PAINTED DAY §7 · the re-dressed sail: paper-canvas cells
        // (the outer cells ARE the marigold trim band), with the
        // leading-edge sleeve and trailing-edge band picking up the
        // wardrobe slate of the cell seams — the old dress's teal /
        // gold panels and chevron emblem are gone.
        if (j === 0) {
          // Leading-edge reinforced sleeve
          col = C.slate;
        } else if (j === CHORD_STATIONS - 2 && baseColor === C.cream) {
          // Trailing-edge trim band
          col = C.slate;
        } else if (baseColor === C.cream) {
          // Stitched rib-pocket cell seams
          if (s === 0 || s === subSpan - 1) {
            col = C.slate;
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

// §7 · matte paper sail (the factory's roughness 1.0 / metalness 0).
// The one gust field (props.tsx gustAt — the same two sines inlined,
// keep the constants in step) ripples the loose cloth: amplitude
// grows from the battened leading edge to the fluttering trailing
// edge and eases toward the tips, on the shared wind clock — the
// sail breathes with the same weather that sways the grass. The
// airspeed term (`uSailAir`, written per frame from the flight's
// live channels) is the loudness: a cruise's gentle billow, a
// dive's hard ripples. Vertex-only — the depth/shadow pass keeps
// the undisplaced sail (a 5 cm shadow wobble would read as noise).
const uSailAir = { value: 0 };
// Look-pass item 12 · painted translucency: the sun behind the cloth
// paints the paper-canvas amber. No subsurface BRDF — an emissive
// wash, gated by the eye looking sunward through the wing (the one
// fixed sun; the SUN_DIR cross-ref convention, water.tsx precedent),
// swelling through the loose trailing edge (thin cloth glows first)
// and breathing with the same gust the cloth flutters on. The marigold
// is the wardrobe's own — the trim band's hue carried through the
// light. Fragment-only: the depth/shadow pass has no hook, so the
// shadow keeps the undisplaced, unglowing sail.
const SUN_DIR = new THREE.Vector3(-210, 118, -135).normalize();
const SAIL_GLOW = new THREE.Color(PALETTE.character.featherRust);
const sailMat = (() => {
  const mat = createLowPolyMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uWindTime;
    shader.uniforms.uSailAir = uSailAir;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uWindTime;
        uniform float uSailAir;
        varying vec3 vSailPos;
        varying float vSailChord;
        varying float vSailGust;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        {
          // The sail's own geometry, recovered from the merged mesh:
          // span station (|x| / half-span) and chord fraction (0 at
          // the battened leading edge, 1 at the loose trailing edge).
          float au = abs(position.x) / 1.9;
          float le = 0.44 - 0.5 * pow(au, 1.12);
          float ch = max(1.08 - 0.6 * pow(au, 1.15), 0.2);
          float v = clamp((le - position.z) / ch, 0.0, 1.0);
          // gustAt's envelope, inlined (props.tsx gustAt).
          float g = 0.58 + 0.26 * sin(uWindTime * 0.31) + 0.16 * sin(uWindTime * 0.83 + 2.1);
          float flap = sin(uWindTime * 5.4 + position.x * 2.6 - position.z * 3.2);
          float amp = 0.05 * v * v * (1.0 - 0.3 * au * au) * g * uSailAir;
          transformed.y += flap * amp;
          transformed.z += cos(uWindTime * 3.1 + position.x * 1.7) * amp * 0.4;
          // The translucency's inputs, handed to the fragment: chord
          // fraction (thin-cloth mask), the gust (the glow breathes
          // with the weather), and the displaced world position.
          vSailChord = v;
          vSailGust = g;
          vSailPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vSailPos;
        varying float vSailChord;
        varying float vSailGust;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          // The painted translucency: strongest when the sun hides
          // straight behind the cloth (the glide toward the light),
          // through the loose trailing edge, riding the gust's
          // breath — an amber wash into the emissive channel, so the
          // hour's tone mapping carries it like any painted light.
          vec3 sailV = normalize(cameraPosition - vSailPos);
          float through = clamp(-dot(sailV, vec3(${SUN_DIR.x.toFixed(6)}, ${SUN_DIR.y.toFixed(6)}, ${SUN_DIR.z.toFixed(6)})), 0.0, 1.0);
          float rim = pow(through, 3.0);
          float thin = 0.3 + 0.7 * vSailChord;
          float breathe = 0.72 + 0.28 * vSailGust;
          totalEmissiveRadiance += vec3(${SAIL_GLOW.r.toFixed(6)}, ${SAIL_GLOW.g.toFixed(6)}, ${SAIL_GLOW.b.toFixed(6)}) * (rim * thin * breathe * 0.9);
        }`,
      );
  };
  mat.customProgramCacheKey = () => "downfall-sail-flutter-v2";
  return mat;
})();
const woodMat = createLowPolyMaterial({
  color: PALETTE.character.sparWood,
});
const ropeMat = createLowPolyMaterial({
  color: PALETTE.character.rope,
});
const brassMat = createLowPolyMaterial({
  color: PALETTE.character.brass,
  roughness: 0.45,
  metalness: 0.35,
});
const leatherMat = createLowPolyMaterial({
  color: PALETTE.character.leather,
});
const rustMat = createLowPolyMaterial({
  color: PALETTE.character.featherRust,
  side: THREE.DoubleSide,
});
const creamMat = createLowPolyMaterial({
  color: PALETTE.character.canvas,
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

  useFrame(() => {
    // The one weather: the streamers flap on the shared wind clock
    // (uWindTime — the same clock the sail's cloth flutters on),
    // their amplitude swelled by the gust field (gustAt) and the
    // live airspeed (uSailAir, written by the Canopy frame below):
    // a cruise's lazy ribbons, a gusty dive's frantic tails. The
    // clock ticks through a pause like every shader clock, so the
    // streamers keep the world's weather while the flight is held.
    const t = uWindTime.value + phaseOffset;
    const gust = 0.55 + 0.75 * gustAt(uWindTime.value);
    const air = 0.45 + 0.85 * uSailAir.value;
    const k = gust * air;
    if (s1.current) {
      s1.current.rotation.x = -0.12 + Math.sin(t * 5.2) * 0.11 * k;
      s1.current.rotation.y = Math.cos(t * 4.1) * 0.08 * k;
    }
    if (s2.current) {
      s2.current.rotation.x = Math.sin(t * 5.2 - 0.85) * 0.14 * k;
      s2.current.rotation.y = Math.cos(t * 4.1 - 0.85) * 0.1 * k;
    }
    if (s3.current) {
      s3.current.rotation.x = Math.sin(t * 5.2 - 1.7) * 0.16 * k;
      s3.current.rotation.y = Math.cos(t * 4.1 - 1.7) * 0.12 * k;
    }
    if (s4.current) {
      s4.current.rotation.x = Math.sin(t * 5.2 - 2.55) * 0.18 * k;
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

  // The flutter's loudness, from the live flight channels: a cruise
  // already lifts the cloth (the sail is never slack in flight), the
  // dive's committed sink reads loud. One uniform write per frame —
  // the uSwell pattern; the controllers freeze under a pause, so the
  // held pose holds its weather.
  useFrame(() => {
    const p = playerTracking;
    const speed = THREE.MathUtils.clamp((p.moveSpeed - 5) / 25, 0, 1);
    uSailAir.value = THREE.MathUtils.clamp(
      0.3 + 0.7 * speed + 0.5 * p.dive,
      0,
      1.2,
    );
  });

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
