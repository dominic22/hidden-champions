"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { gradientMap, PALETTE } from "@/lib/palette";

// The crafted wooden-spar glider (world design §3.4 State 2,
// .opencode/design/downfall-world/design.md): a 3.8 m stitched-canvas
// wing — swept timber spars with a gull kink at mid-span (+5° inner,
// −8° outer, both swept back 14°), a carved bronze-bound nose boss, a
// 1.15 m central keel riding ~4 mm under the sail cloth, rope lashings
// and a twin-cord trapeze crossbar the Skyfarer's gauntlets grip —
// with two articulated wingtip streamers. The design renames this
// file glider-rig.tsx; it stays canopy.tsx: the mount/nesting contract
// with airborne.tsx (canopyDeploy > canopySway > Canopy) is the
// shipped no-snap machinery and a rename is churn with no payoff.
// The crossbar: §3.4 gives "(0, 0.56, 0.12)" as glider-root space,
// which would sit inside the wing — read as body space it is the
// raised hands; the live gliding pose (arms x −2.62, z ∓0.08) puts
// the gloves at body (±0.20, 0.66, 0.18), so the 0.44 m bar centres
// at glider-local (0, −0.76, −0.04) against the (0, 1.42, 0.22)
// mount and the gauntlets swallow its ends. Frame parts merge per
// material at module scope (the sky-islands bucket pattern, index
// state normalized per the pilot merge fix); the sail is the old
// canopy's non-indexed flat-facet pattern — vertex colors per panel,
// DoubleSide, zero per-frame vertex writes. The streamers undulate
// on a cosmetic clock (§3.4: sin(t·5.2 − seg·0.9)·0.14) that, like
// the deploy spring, is not gated on the pause menu.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Frame constants (§3.4 State 2): the nose boss is the origin story —
// both spars and the keel root there — and the leading edge sweeps
// back 14° with the gull kink at mid-span.
const HALF_SPAN = 1.9;
const NOSE = V(0, 0.04, 0.42);
const KINK_X = 0.95;
const TAN_SWEEP = Math.tan(THREE.MathUtils.degToRad(14));
const TAN_IN = Math.tan(THREE.MathUtils.degToRad(5));
const TAN_OUT = Math.tan(THREE.MathUtils.degToRad(8));
const MID = V(KINK_X, NOSE.y + KINK_X * TAN_IN, NOSE.z - KINK_X * TAN_SWEEP);
const TIP = V(
  HALF_SPAN,
  MID.y - (HALF_SPAN - KINK_X) * TAN_OUT,
  NOSE.z - HALF_SPAN * TAN_SWEEP,
);
const MID_L = V(-MID.x, MID.y, MID.z);
const TIP_L = V(-TIP.x, TIP.y, TIP.z);
// The trapeze crossbar (see header): at the raised hands.
const CROSSBAR = V(0, -0.76, -0.04);
// Sail constants: chord 1.05 m centre → 0.52 m tip, a 12 cm
// rust leading-edge border strip, the trailing edge drooping 6 cm
// behind the spar line and scalloped (mid-panel chord × 0.93).
const CHORD_CENTER = 1.05;
const CHORD_TIP = 0.52;
const BORDER = 0.12;
const TE_DROOP = 0.06;

const leY = (ax: number) =>
  ax <= KINK_X ? NOSE.y + ax * TAN_IN : MID.y - (ax - KINK_X) * TAN_OUT;
const leZ = (ax: number) => NOSE.z - ax * TAN_SWEEP;
const chordAt = (ax: number) =>
  CHORD_CENTER - (CHORD_CENTER - CHORD_TIP) * (ax / HALF_SPAN);

// An oriented, tapered cylinder between two points — the suspension
// line pattern from the shipped canopy, generalized to the frame.
function strut(
  from: THREE.Vector3,
  to: THREE.Vector3,
  rFrom: number,
  rTo: number,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(rTo, rFrom, from.distanceTo(to), 6);
  geo.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      V(0, 1, 0),
      to.clone().sub(from).normalize(),
    ),
  );
  geo.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  return geo;
}

// A rope ring around an axis — the lashing pattern.
function ring(
  center: THREE.Vector3,
  axis: THREE.Vector3,
  R: number,
  r: number,
): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(R, r, 5, 10);
  geo.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      V(0, 0, 1),
      axis.clone().normalize(),
    ),
  );
  geo.translate(center.x, center.y, center.z);
  return geo;
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Uniform index state is a merge precondition (the pilot merge
  // fix): flatten indexed parts to a triangle soup first; authored
  // normals ride along and the rendered triangles are identical.
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const out = mergeGeometries(flat);
  if (!out) throw new Error("glider frame failed to merge");
  return out;
}

// The timber frame: four spar segments (inner + outer per side), the
// keel and the crossbar — one merged sparWood mesh.
const frameGeo = merged([
  strut(NOSE, MID, 0.032, 0.027),
  strut(MID, TIP, 0.027, 0.022),
  strut(NOSE, MID_L, 0.032, 0.027),
  strut(MID_L, TIP_L, 0.027, 0.022),
  // The 1.15 m keel, parallel to and ~4 mm under the sail cloth.
  strut(V(0, 0.015, 0.4), V(0, -0.055, -0.75), 0.024, 0.02),
  // The 0.44 m control crossbar at the gauntlets.
  strut(V(-0.22, CROSSBAR.y, CROSSBAR.z), V(0.22, CROSSBAR.y, CROSSBAR.z), 0.02, 0.02),
]);

// The carved bronze-bound nose boss where the spars meet, one merged
// brass mesh.
const bossCyl = new THREE.CylinderGeometry(0.048, 0.048, 0.1, 6);
bossCyl.rotateX(Math.PI / 2);
bossCyl.translate(0, 0.04, 0.44);
const bossCone = new THREE.ConeGeometry(0.05, 0.07, 6);
bossCone.rotateX(Math.PI / 2);
bossCone.translate(0, 0.04, 0.505);
const brassGeo = merged([bossCyl, bossCone]);

// Twin angled down-cords from the keel to the bar ends, plus rope
// lashings at the spar kinks and the boss — one merged rope mesh.
const ropeGeo = merged([
  strut(V(0.025, 0.012, 0.24), V(0.22, CROSSBAR.y, CROSSBAR.z), 0.008, 0.008),
  strut(V(-0.025, 0.012, 0.24), V(-0.22, CROSSBAR.y, CROSSBAR.z), 0.008, 0.008),
  ring(MID, TIP.clone().sub(MID), 0.036, 0.0075),
  ring(MID_L, TIP_L.clone().sub(MID_L), 0.036, 0.0075),
  ring(V(0, 0.04, 0.37), V(0, 0, 1), 0.05, 0.008),
]);

// The stitched 8-panel sail (§3.4 State 2): centre 4 panels cream,
// flanking 2 rust chevron, outer 2 sea-teal; gold-embroidered seams
// between the centre panels; a rust leading-edge border; a scalloped
// trailing edge. Stations are [x, the body colour of the gap starting
// here, mid-panel scallop].
const sail = new THREE.Color(PALETTE.character.canvas);
const teal = new THREE.Color(PALETTE.character.featherTeal);
const rust = new THREE.Color(PALETTE.character.featherRust);
const gold = new THREE.Color(PALETTE.character.brass);
const ST: Array<{ x: number; c: THREE.Color; scallop: boolean }> = [
  { x: -1.9, c: teal, scallop: false },
  { x: -1.6625, c: teal, scallop: true },
  { x: -1.425, c: rust, scallop: false },
  { x: -1.1875, c: rust, scallop: true },
  { x: -0.95, c: sail, scallop: false },
  { x: -0.7125, c: sail, scallop: true },
  { x: -0.49, c: gold, scallop: false },
  { x: -0.46, c: sail, scallop: false },
  { x: -0.2375, c: sail, scallop: true },
  { x: -0.015, c: gold, scallop: false },
  { x: 0.015, c: sail, scallop: false },
  { x: 0.2375, c: sail, scallop: true },
  { x: 0.46, c: gold, scallop: false },
  { x: 0.49, c: sail, scallop: false },
  { x: 0.7125, c: sail, scallop: true },
  { x: 0.95, c: rust, scallop: false },
  { x: 1.1875, c: rust, scallop: true },
  { x: 1.425, c: teal, scallop: false },
  { x: 1.6625, c: teal, scallop: true },
  { x: 1.9, c: teal, scallop: false },
];

// Vertex at spanwise x, chord station j: 0 = the spar line, 1 = the
// border strip's end, 2 = the drooping, scalloped trailing edge.
function sailVertex(
  x: number,
  j: 0 | 1 | 2,
  scallop: boolean,
  out: THREE.Vector3,
) {
  const ax = Math.abs(x);
  const chord = chordAt(ax) * (scallop ? 0.93 : 1);
  if (j === 0) out.set(x, leY(ax), leZ(ax));
  else if (j === 1) out.set(x, leY(ax), leZ(ax) - BORDER);
  else out.set(x, leY(ax) - TE_DROOP, leZ(ax) - chord);
  return out;
}

function sailGeometry(): THREE.BufferGeometry {
  // Non-indexed quads (two triangles each) — flat facets between the
  // stations read as stitched panels; vertex colors are constant per
  // gap (the shipped canopy pattern).
  const positions: number[] = [];
  const colors: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const d = new THREE.Vector3();
  const facet = (color: THREE.Color) => {
    for (const v of [a, b, d]) {
      positions.push(v.x, v.y, v.z);
      colors.push(color.r, color.g, color.b);
    }
    for (const v of [a, c, d]) {
      positions.push(v.x, v.y, v.z);
      colors.push(color.r, color.g, color.b);
    }
  };
  for (let i = 0; i < ST.length - 1; i++) {
    const s0 = ST[i];
    const s1 = ST[i + 1];
    // Rust leading-edge border strip, then the panel body out to the
    // scalloped trailing edge.
    sailVertex(s0.x, 0, s0.scallop, a);
    sailVertex(s1.x, 0, s1.scallop, b);
    sailVertex(s0.x, 1, s0.scallop, c);
    sailVertex(s1.x, 1, s1.scallop, d);
    facet(rust);
    sailVertex(s0.x, 1, s0.scallop, a);
    sailVertex(s1.x, 1, s1.scallop, b);
    sailVertex(s0.x, 2, s0.scallop, c);
    sailVertex(s1.x, 2, s1.scallop, d);
    facet(s0.c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

const sailGeo = sailGeometry();

// Module-scope materials, created once and shared (§2.9 ramp). The
// sail is double-sided: a wing visible from both sides in flight.
// Its geometry is non-indexed, so computeVertexNormals yields flat
// per-face normals — the design's flat-shaded panels come from the
// geometry itself.
const sailMat = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
  side: THREE.DoubleSide,
});
const sparMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.sparWood,
  gradientMap,
});
const brassMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.brass,
  gradientMap,
});
const ropeMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.rope,
  gradientMap,
});
const rustMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.featherRust,
  gradientMap,
});
const creamMat = new THREE.MeshToonMaterial({
  color: PALETTE.character.canvas,
  gradientMap,
});

// The wingtip streamers (§3.4 State 2): 1.35 m articulated 4-segment
// red-and-cream ribbons, 0.09 m wide.
const STREAMER_SEG = 0.3375;

export function Canopy() {
  const segs = useRef<THREE.Group[]>([]);
  const anim = useRef({ t: 0 });

  // Undulation on a cosmetic clock — the rotation writes are the only
  // per-frame work, against per-mount refs (the pilot's anim pattern).
  useFrame((_, delta) => {
    const a = anim.current;
    a.t += Math.min(delta, 1 / 20);
    for (let k = 0; k < 8; k++) {
      const g = segs.current[k];
      if (g) g.rotation.x = Math.sin(a.t * 5.2 - (k % 4) * 0.9) * 0.14;
    }
  });

  const segRef =
    (k: number) =>
    (g: THREE.Group | null): void => {
      if (g) segs.current[k] = g;
    };

  const streamer = (side: 1 | -1, first: number) => (
    <group position={[side * 1.82, -0.12, -0.22]} ref={segRef(first)}>
      <mesh position={[0, 0, -STREAMER_SEG / 2]} material={rustMat}>
        <boxGeometry args={[0.09, 0.012, STREAMER_SEG]} />
      </mesh>
      <group position={[0, 0, -STREAMER_SEG]} ref={segRef(first + 1)}>
        <mesh position={[0, 0, -STREAMER_SEG / 2]} material={creamMat}>
          <boxGeometry args={[0.09, 0.012, STREAMER_SEG]} />
        </mesh>
        <group position={[0, 0, -STREAMER_SEG]} ref={segRef(first + 2)}>
          <mesh position={[0, 0, -STREAMER_SEG / 2]} material={rustMat}>
            <boxGeometry args={[0.09, 0.012, STREAMER_SEG]} />
          </mesh>
          <group position={[0, 0, -STREAMER_SEG]} ref={segRef(first + 3)}>
            <mesh position={[0, 0, -STREAMER_SEG / 2]} material={creamMat}>
              <boxGeometry args={[0.09, 0.012, STREAMER_SEG]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );

  return (
    <group>
      <mesh geometry={sailGeo} material={sailMat} />
      <mesh geometry={frameGeo} material={sparMat} />
      <mesh geometry={brassGeo} material={brassMat} />
      <mesh geometry={ropeGeo} material={ropeMat} />
      {streamer(1, 0)}
      {streamer(-1, 4)}
    </group>
  );
}
