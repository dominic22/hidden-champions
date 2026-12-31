import * as T from 'three'
import { bridge, bridgeHeight, land, props, skywalk } from './world.mjs'
import { depth, flights, terrace, vertical } from './terrain.mjs'

// Paint each terrace once. A broken edge of grass and flowers overlaps the
// paving, with the path widening around the plaza and at stair landings.
function meadow(bounds, paving, random) {
  const [left, top, right, bottom] = bounds
  const canvas = document.createElement('canvas')
  canvas.width = right - left
  canvas.height = bottom - top
  const c = canvas.getContext('2d')
  const { width, height } = canvas
  c.scale(.48, .48)
  c.fillStyle = c.createPattern(paving, 'repeat')
  c.fillRect(0, 0, width / .48, height / .48)
  c.resetTransform()
  c.fillStyle = '#e7bb74a0'
  c.fillRect(0, 0, width, height)
  function verge(x, y) {
    const wx = left + x
    const wy = top + y
    const lane = bottom === 230 ? 26 : top === -725 ? -596 : -725
    const radius = bottom === 230 ? 90 : top === -725 ? 51 : 82
    let edge = Math.abs(wy - lane - 26 * Math.sin(wx / 156)) - radius - 17 * Math.sin(wx / 83)
    if (wx > 580 && wx < 1150 && wy > -300) edge = Math.min(edge, Math.hypot(wx - 922, wy + 38) - 185)
    if (top < -900) edge = Math.min(edge, Math.abs(wy + 907 - 32 * Math.sin(wx / 166)) - 47,
      Math.abs(wx + 1270 - (wy + 840) * .52) - 47)
    for (const [l, , r] of flights) edge = Math.min(edge, Math.abs(wx - (l + r) / 2) - 71)
    return edge + 6 * Math.sin(wx / 17 + wy / 26)
  }
  for (let y = -10; y < height + 20; y += 7) {
    for (let x = -10; x < width + 20; x += 7) {
      const edge = verge(x, y)
      if (edge < -12) continue
      const v = 34 + Math.sin(x / 62 + y / 32) * 4 + random() * 6
      c.fillStyle = `hsla(${edge < 14 ? 80 : 112},35%,${v}%,${Math.min(1, (edge + 12) / 33)})`
      c.beginPath()
      c.arc(x + random() * 7, y, 9 + random() * 8, 0, 7)
      c.fill()
    }
  }
  for (let i = 0; i < width * height / 32; i++) {
    const x = random() * width, y = random() * height
    const grass = verge(x, y) > 0
    c.fillStyle = random() < .5 ? '#fff7ad36' : '#392c2629'
    c.fillRect(x, y, grass ? 2 : 5, grass ? 2 + random() * 6 : 2)
    if (grass && random() < .018) {
      c.fillStyle = random() < .5 ? '#ffdda0' : '#e9c9f9'
      for (let j = 0; j < 6; j++) c.fillRect(x + random() * 18, y + random() * 12, 3, 3)
    }
  }
  for (const p of props) {
    if (p.patrol || !p.depth) continue
    c.save()
    c.translate(p.x - left, p.y - top)
    c.scale(p.width * .76, Math.min(80, p.width * .35))
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    shade.addColorStop(0, '#2b1522c4')
    shade.addColorStop(1, 'transparent')
    c.fillStyle = shade
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function buildLandscape(scene, art, texture) {
  let seed = 14
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const solid = new T.MeshLambertMaterial({ flatShading: true })
  const wood = new T.BoxGeometry()
  const rock = new T.DodecahedronGeometry(1)
  const batches = new Map()
  // Batch the individual stone, timber and plant details by shape.
  function instance(shape, color, x, h, z, w, height, length, turn = 0, tilt = 0) {
    if (!batches.has(shape)) batches.set(shape, [])
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, turn, tilt))
    m.scale(new T.Vector3(w, height, length)).setPosition(x, h, z * depth)
    batches.get(shape).push([m, color])
  }
  const panels = new Map()
  const plane = new T.PlaneGeometry(1, 1)
  function panel(name, x, bottom, y, w, h) {
    if (!panels.has(name)) panels.set(name, new T.MeshLambertMaterial({
      map: texture(name), alphaTest: .4, side: T.DoubleSide,
    }))
    const mesh = new T.Mesh(plane, panels.get(name))
    mesh.scale.set(w, h * vertical, 1)
    mesh.position.set(x, bottom + h * vertical / 2, y * depth)
    mesh.castShadow = name !== 'cliff'
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  function bush(x, y, h, size) {
    panel('bush', x, h - size * .21, y, random() < .5 ? size : -size, size * .78)
  }
  function tree(x, y, h, w) {
    instance(wood, '#61402c', x, h + w * .46, y, w * .11, w * .96, w * .14, .25)
    for (let i = 0; i < 7; i++) {
      const dx = Math.sin(i * 2.4) * w * .27
      bush(x + dx, y + i * 4, h + w * (.66 + random() * .49), w * (.56 + random() * .41))
    }
    bush(x, y + 23, h, w * .48)
  }
  for (const bounds of land) {
    const [l, t, r, b] = bounds
    // The plaza shares its southern section with the shopping street.
    const end = l === 580 ? -170 : b
    const h = t < -500 ? terrace * vertical : 0
    const geometry = new T.PlaneGeometry(r - l, (end - t) * depth, Math.ceil((r - l) / 43), 6)
    geometry.rotateX(-Math.PI / 2)
    const pos = geometry.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = (l + r) / 2 + pos.getX(i)
      const y = (t + end) / 2 + pos.getZ(i) / depth
      if (Math.abs(y - b) < 1 && !flights.some(([a, , d]) => x > a - 55 && x < d + 55)) {
        pos.setZ(i, pos.getZ(i) + random() * 22)
      }
    }
    // Crop the overlap without rescaling the plaza's paving.
    const uv = geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (1 - uv.getY(i)) * (end - t) / (b - t))
    const floor = new T.Mesh(geometry, new T.MeshLambertMaterial({ map: meadow(bounds, art.paving, random) }))
    floor.position.set((l + r) / 2, h, (t + end) * depth / 2)
    floor.receiveShadow = true
    scene.add(floor)
    if (end !== b) {
      for (let x = 606; x < 1080; x += 83) bush(x, t + 11, 0, 126 + random() * 51)
      continue
    }

    // Taper the floating rock underneath the rim. The crags also hide the
    // exposed sides of the stair landings without covering the actual treads.
    for (let x = l + 26; x < r; x += 74) {
      const stair = flights.some(([a, top, d]) => b === top && x > a - 32 && x < d + 32)
      const drop = h ? 550 : 390 + 190 * Math.sin(x / 290) + random() * 105
      const stone = ['#735950', '#68534b', '#836459', '#584450'][Math.floor(random() * 4)]
      instance(rock, stone, x, h - drop * .6, b - (stair ? 116 : 47), 110, drop * .62, 125, random())
      if (stair) continue
      instance(rock, '#98745a', x, h - 69, b - 19, 78, 66, 70, random())
      instance(rock, '#66793d', x, h - 18, b - 9, 68, 19, 46, random())
      if (random() < .78) bush(x, b + 32, h - 46, 53 + random() * 109)
    }
    for (let x = l + 115; x < r; x += 224) {
      if (flights.some(([a, top, d]) => b === top && x > a - 165 && x < d + 165)) continue
      const height = h ? 415 : 284 + random() * 190
      panel('cliff', x, h - (height - 21) * vertical, b + 49 + random() * 5,
        random() < .5 ? -330 : 330, height)
      bush(x - 42, b + 62, h - 18, 89 + random() * 90)
    }
    for (let x = l + 35; x < r; x += 92) {
      if (flights.some(([a, , d]) => x > a - 45 && x < d + 45)) continue
      if (l === -2300 && x > 535) continue
      bush(x, t + 12, h, 114 + random() * 69)
    }
  }

  for (const x of [-2510, -1970, -1880, -1480, -1140, -820, -590]) {
    tree(x, -1074, terrace * vertical, 208 + random() * 104)
  }
  for (const x of [896, 1110, 1608, 2024, 2410, 2580, 2850, 2940]) {
    tree(x, -721, terrace * vertical, 196 + random() * 111)
  }
  for (const x of [-2280, -1660, -755, -138, 345, 748, 912, 1727, 2080, 2780, 3060, 3690, 4025]) {
    tree(x, x < 580 ? -171 : x < 1320 ? -316 : -234, 0, 192 + random() * 128)
  }

  for (const [left, top, right, bottom] of flights) {
    const count = Math.round((bottom - top) / 19)
    const run = (bottom - top) / count
    const step = terrace * vertical / count
    for (let i = 0; i < count; i++) {
      const y = top + run * (i + .5), h = (count - i - .5) * step
      const mid = (left + right) / 2
      instance(wood, i % 2 ? '#98613c' : '#a26c43', mid, h - step / 2, y,
        right - left, step + 1, run * depth + 1)
      instance(wood, '#c69961', mid, h, y, right - left, 4, run * depth + 4)
      instance(wood, '#613f29', mid, h - 4, y + run / 2, right - left, 5, 4)
      for (let j = 0; j < 6; j++) {
        instance(wood, j % 2 ? '#b58350' : '#d4ab78', mid + (random() - .5) * 138, h + 2,
          y + (random() - .5) * run, 10 + random() * 49, .6, 1.8)
      }
      for (const x of [left, right]) {
        instance(wood, '#65412b', x, h, y, 15, step * 2, run * depth + 1)
        if (i % 3 === 0 || i === count - 1) {
          instance(wood, '#795137', x, h + 29, y, 14, 98, 14)
          instance(wood, '#be9558', x, h + 78, y, 19, 6, 19)
        }
        if (i % 2 === 0) bush(x + (x === left ? -70 : 70), y, h, 100 + random() * 50)
      }
    }
  }
  const [l, t, r, b] = skywalk
  for (let x = l + 13; x < r; x += 26) {
    instance(wood, random() < .5 ? '#a56c41' : '#b4794a', x, terrace * vertical - 10,
      (t + b) / 2, 25, 20, (b - t) * depth)
  }
  for (let x = -358; x < 850; x += 172) {
    instance(wood, '#684134', x, terrace * vertical + 103, t, 10, 208, 10)
    instance(wood, '#55342a', x, terrace * vertical + 202, t, 174, 10, 10)
  }
  // Painted stone parapets enclose the walkable arch.
  panel('stone-bridge', 1490, -75 * vertical, 67, 406, 245)
  panel('stone-bridge', 1490, -75 * vertical, -63, 406, 245)
  for (let i = 0; i < 20; i++) {
    const x = bridge[0] + 17 * i, mid = x + 8.5
    const delta = (bridgeHeight(x + 17, 0) - bridgeHeight(x, 0)) * vertical
    const tilt = Math.atan2(delta, 17)
    const h = bridgeHeight(mid, 0) * vertical
    instance(wood, i % 2 ? '#ae9782' : '#bba58c', mid, h - 12, 0, Math.hypot(17, delta) + 2, 24, 156, 0, tilt)
  }
  for (const edge of [1320, 1660]) {
    for (let y = -490; y < 230; y += 38) {
      if (Math.abs(y) < 93) continue
      const s = 24 + 32 * random()
      instance(rock, '#7a7560', edge, -16, y, s, s * .75, s * 1.3, random())
      if (random() < .73) bush(edge, y, 1, s * 2.25)
    }
  }
  for (const [shape, items] of batches) {
    const mesh = new T.InstancedMesh(shape, solid, items.length)
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, new T.Color(color))
    })
    mesh.receiveShadow = mesh.castShadow = true
    scene.add(mesh)
  }

  // Flow down from Shrine Hill, under Great Bridge and over the island edge.
  const clock = { value: 0 }
  const water = new T.ShaderMaterial({
    uniforms: { clock, cascade: { value: false } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float clock;
      uniform bool cascade;
      varying vec2 vUv;
      void main() {
        float x = vUv.x, y = 1. - vUv.y;
        float f = y * 17. - clock * 1.4;
        float chop = sin(x * 32. + f) + .4 * sin(x * 65. - f * 2.);
        float edge = abs(x - .5) * 2.;
        vec3 color;
        if (cascade) {
          float u = x + .003 * chop + .007 * sin(21. * x + y * 5.);
          float strand = sin(u * 58.) + .52 * sin(u * 157.) + .35 * sin(u * 279.);
          float streak = smoothstep(.2, 1.7, strand + .4 * sin(f * 1.7 + 52. * u));
          float spray = smoothstep(.72, .99, y + chop * .054) + .52 * exp(-y * 21.);
          float veil = .24 + .12 * sin(u * 21.) + streak * .38 + spray - edge * edge * .16;
          color = mix(vec3(.022,.18,.24), vec3(.72,.96,.88), clamp(veil, .0, 1.));
        } else {
          float ripple = sin(273. * y + chop * 1.2 - clock * 4.) * sin(f * 3. - x * 17. + chop);
          float bank = edge + .04 * chop + .12 * sin(y * 19.);
          float foam = smoothstep(.83, 1.13, bank) + .46 * smoothstep(.74, .99, ripple);
          color = mix(vec3(.019,.143,.21), vec3(.083,.54,.51), bank * bank + ripple * .11);
          color = mix(color, vec3(.67,.96,.88), clamp(foam,0.,1.));
        }
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  })
  const cascade = water.clone()
  cascade.uniforms.clock = clock
  cascade.uniforms.cascade.value = true
  const river = new T.Mesh(new T.PlaneGeometry(342, 820 * depth), water)
  river.rotation.x = -Math.PI / 2
  river.position.set(1490, -32, -110 * depth)
  scene.add(river)
  const spray = []
  for (const [x, y, w, top, bottom] of [[1490, -520, 318, terrace * vertical, -32],
    [1490, 230, 340, -32, -716], [-1150, 234, 90, 0, -610], [1922, 234, 76, 0, -510]]) {
    const lip = new T.Mesh(new T.PlaneGeometry(w, 136), water)
    lip.rotation.x = -Math.PI / 2
    lip.position.set(x, top + 2, y * depth + 32)
    scene.add(lip)
    const fall = new T.Mesh(new T.PlaneGeometry(w, top - bottom + 4), cascade)
    fall.position.set(x, (top + bottom) / 2, y * depth + 98)
    scene.add(fall)
    for (let i = 0; i < 7; i++) {
      const mist = new T.Sprite(new T.SpriteMaterial({ map: texture('cloud'), opacity: .5, depthWrite: false }))
      mist.position.set(x + w * (i / 6 - .5), bottom + 29, y * depth + 123)
      mist.scale.set(168, 116, 1)
      scene.add(mist)
      spray.push(mist)
    }
  }
  return time => {
    clock.value = time
    spray.forEach((mist, i) => { mist.scale.y = 110 + 23 * Math.sin(time * 2.8 + i) })
  }
}
