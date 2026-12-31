import { bridge, bridgeHeight, charred, cloudwatch, eastEdge, hour, land, leaves, marketSteps, props, skywalk, stairs, state, visible, westSteps } from './world.mjs'
import { paintRoom, towerClock } from './interior.mjs'
import { groundY, rise } from './terrain.mjs'

const art = {}
const extras = ['sky', 'sea', 'bush', 'cloud', 'cliff', 'fall', 'paving', 'stone-bridge',
  'shiro-idle', 'shiro-steps', 'shiro-run', 'shiro-inspect', 'shiro-think', 'crate', 'noren-bread', 'shop-awning',
  'prop-magnifying-glass', 'prop-notebook']
const street = document.createElement('canvas')
const interior = document.createElement('canvas')
const deck = document.createElement('canvas')
const canvas = document.querySelector('#town')
const ctx = canvas.getContext('2d')
const landscape = document.querySelector('#landscape')
let outdoors
export const camera = { x: 0, y: -92, scale: 1, level: 0 }
const { player } = state
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const noise = i => Math.sin(7852.7 * i) * .5 + .5
const height = p => p.width * art[p.art].height / art[p.art].width
const sorted = [...props, player]

export async function prepare() {
  art.cloudwatch = document.querySelector('#tower-pin')
  await Promise.all([...new Set([...extras, ...props.map(p => p.art)])].map(async name => {
    if (name === 'cloudwatch') return
    const image = new Image()
    image.src = `./art/${name}.webp`
    await image.decode()
    art[name] = image
  }))
  paintTower()
  const gl = landscape.getContext('webgl2', { antialias: true, alpha: false })
  if (gl) {
    try {
      const { createOutdoors } = await import('./outdoors.mjs')
      outdoors = createOutdoors(landscape, gl, art, (brush, actor, time) => sprite(actor, time, brush))
      landscape.hidden = false
    } catch (error) {
      console.warn('Three.js unavailable; using the Canvas town.', error)
    }
  }
  if (!outdoors) paintStreet()
  resize()
}

function resize() {
  const ratio = Math.min(2, devicePixelRatio)
  canvas.width = innerWidth * ratio
  canvas.height = innerHeight * ratio
  outdoors?.resize()
  camera.scale = zoom()
}
window.addEventListener('resize', resize)

// At district zoom, keep both the finial and the street in the frame.
const towerView = () => clamp((830 - Math.abs(player.x - cloudwatch.prop.x)) / 500, 0, 1)
function zoom(level = camera.level) {
  if (state.inside) return Math.min(innerHeight / 732, innerWidth / 760)
  const normal = outdoors ? Math.min(innerHeight / 1050, innerWidth / 800) : Math.min(innerHeight / 760, innerWidth / 600)
  if (level === 1) return normal * (.56 - .09 * towerView())
  return level === 2 ? Math.min(innerWidth / (eastEdge + 3020), innerHeight / 2490) : normal
}
export function switchScene() {
  landscape.hidden = !outdoors || !!state.inside
  if (state.inside) paintRoom(interior, state.inside.room, art)
  camera.x = state.inside ? 0 : player.x
  camera.y = state.inside ? -80 : player.y - elevation(player.x, player.y) - 120
  camera.scale = zoom()
}
export function elevation(x, y) {
  if (state.inside) return 0
  return outdoors ? rise(x, y) : bridgeHeight(x, y)
}
export function onGround({ x, y }) {
  if (state.inside) return { x, y }
  return { x, y: outdoors ? groundY(x, y) : y + bridgeHeight(x, y) }
}
export function project(x, y) {
  return { x: innerWidth / 2 + (x - camera.x) * camera.scale,
    y: innerHeight / 2 + (y - camera.y) * camera.scale }
}
export function unproject(x, y) {
  return { x: (x - innerWidth / 2) / camera.scale + camera.x,
    y: (y - innerHeight / 2) / camera.scale + camera.y }
}
export function hit(p, point) {
  const y = point.y + elevation(p.x, p.y)
  if (p.art === 'stairs') return Math.abs(point.x - p.x) < 106 && point.y > -375 && point.y <= 16
  if (p.art === 'leaves') return Math.abs(point.x - p.x) < 53 && Math.abs(y - p.y) < 34
  if (p.art === 'exit') return Math.abs(point.x) < 110 && point.y > 158 && point.y < 270
  if (p.tabletop) return Math.abs(point.x - p.x) < 72 && point.y <= p.y && point.y > p.y - 170
  return Math.abs(point.x - p.x) < Math.max(34, p.width / 2) &&
    y <= p.y + 12 && y >= p.y - height(p)
}

function glow(c, x, y, w, h, color) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}
function bushes(c, x, y, w, count) {
  for (let i = 0; i < count; i++) {
    const size = 60 + 93 * noise(x + i * 9)
    c.drawImage(art.bush, x + w * i / count - size / 2, y - size * .73, size, size)
  }
}

// Build the pagoda once from the town's painted timber, eaves and street entrance.
function paintTower() {
  const tower = art.cloudwatch
  tower.width = 420
  tower.height = 888
  const c = tower.getContext('2d')
  const roof = art['clock-tower']
  c.drawImage(art.machiya, 30, 430, 360, 455)
  c.fillStyle = '#452718'
  c.fillRect(110, 105, 202, 529)
  c.drawImage(roof, 0, 0, 275, 112, 44, 0, 332, 135)
  for (let i = 0; i < 3; i++) {
    const y = 118 + i * 157
    const w = 360 + i * 28
    c.drawImage(roof, 0, 184, 275, 142, (420 - w) / 2, y, w, 207)
    for (let j = 0; j < 5; j++) {
      const x = 126 + j * 31
      const top = y + 99 - j * 2
      c.fillStyle = '#2e1b16'
      c.fillRect(x - 3, top - 3, 29, 56)
      c.fillStyle = (i + j) % 3 ? '#f5c473' : '#966746'
      c.fillRect(x, top, 23, 50)
      c.fillStyle = '#663e27'
      c.fillRect(x + 10, top, 3, 50)
      c.fillRect(x, top + 23, 23, 3)
    }
    for (const x of [80 - i * 7, 305 + i * 7]) {
      glow(c, x + 14, y + 114, 52, 54, '#ffb04788')
      c.drawImage(art['lantern-festival'], x, y + 87, 29, 63)
    }
  }
}

// Bake the painted surfaces once. The same rectangles define collision in world.mjs.
function paintStreet() {
  street.width = eastEdge + 2910
  street.height = 2240
  const c = street.getContext('2d')
  c.translate(2750, 1320)
  for (const [l, t, r, b] of [land[2], land[4], land[0], land[3]]) {
    const count = Math.ceil((r - l) / 345)
    const w = (r - l) / count
    for (let i = 0; i < count; i++) {
      const h = 238 + 160 * noise(i) + 260 * Math.sin(Math.PI * (i + .5) / count)
      c.save()
      c.translate(l + i * w + w / 2, b - 30)
      if (i % 2) c.scale(-1, 1)
      c.drawImage(art.cliff, -w * .59, 0, w * 1.18, h)
      c.restore()
    }
    bushes(c, l, t, r - l, count * 5)
  }
  bushes(c, 611, -310, 443, 8)
  for (const x of [-2510, -2060, -1230, -793, -511]) {
    c.drawImage(art.bush, x - 124, -1300, 248, 287)
  }
  c.save()
  c.beginPath()
  for (const [l, t, r, b] of land) c.rect(l, t, r - l, b - t)
  c.clip()
  c.fillStyle = c.createPattern(art.paving, 'repeat')
  c.scale(.61, .58)
  c.fillRect(-4300, -2000, 4300 + eastEdge / .61, 2500)
  c.scale(1 / .61, 1 / .58)
  const light = c.createLinearGradient(0, -176, 0, 255)
  light.addColorStop(0, '#592d2566')
  light.addColorStop(.5, '#ffba5b22')
  light.addColorStop(1, '#25182d99')
  c.fillStyle = light
  c.fillRect(-2600, -1120, 2600 + eastEdge, 1400)
  c.fillStyle = '#9d713844'
  c.fillRect(-2600, -1120, 2180, 590)
  for (const x of [-2220, -1680, -1010, -616]) glow(c, x, -968, 370, 139, '#281c2ebd')
  for (let i = 0; i < 165; i++) {
    const x = -2520 + noise(17 * i) * 2040
    const y = -940 + noise(i * 25) * 216
    glow(c, x, y, 78, 21, '#3031233f')
  }
  // Shade from the eaves, foliage and foreground rail, with sunlit gaps.
  c.fillStyle = '#281b3566'
  for (const x of [-1680, -1220, -680, 690, 1880, 2260, 2870, 3410, 3990]) {
    c.beginPath()
    c.moveTo(x - 260, -200)
    c.lineTo(x + 235, -200)
    c.lineTo(x + 70, 6)
    c.lineTo(x - 480, 96)
    c.fill()
  }
  for (let i = 0; i < 1120; i++) {
    const x = noise(i * 3) * (eastEdge + 1800) - 1800
    const y = 200 - noise(i * 11) * 150 + 80 * Math.sin(x / 127)
    glow(c, x, y, 18 + noise(i) * 55, 14, '#26163342')
  }
  for (let i = 0; i < 2100; i++) {
    const x = noise(i * 2) * (eastEdge + 2600) - 2600
    const y = noise(i * 7) * 1400 - 1120
    c.fillStyle = ['#ffda80', '#8f592f', '#896637', '#fff2bc'][i % 4]
    c.beginPath()
    c.ellipse(x, y, 1 + noise(i) * 5, 1.6, noise(i * 5) * 2 - 1, 0, 7)
    c.fill()
  }
  c.restore()
  for (const x of [850, 1290]) bushes(c, x, -335, x === 850 ? 209 : 685, 8)
  for (const [l, t, r, b] of [stairs, westSteps, marketSteps]) {
    for (let y = t; y < b; y += 20) {
      c.drawImage(art.paving, (y - t) * 3, 0, 410, 63, l, y, r - l, 20)
      c.fillStyle = '#452d2c99'
      c.fillRect(l, y + 10, r - l, 10)
      c.fillStyle = '#ffe6b4aa'
      c.fillRect(l, y + 8, r - l, 2)
    }
  }
  const [left, top, right, bottom] = skywalk
  c.fillStyle = '#462420'
  c.fillRect(left, top, right - left, bottom - top + 16)
  for (let x = left; x < right; x += 27) {
    c.fillStyle = `hsl(27 41% ${41 + noise(x) * 15}%)`
    c.fillRect(x, top, 25, bottom - top)
    c.fillStyle = '#f7c17c'
    c.fillRect(x, top, 2, bottom - top)
  }
  for (let x = -358; x < 850; x += 172) {
    c.fillStyle = '#44271c'
    c.fillRect(x - 6, top - 151, 12, 157)
    c.fillRect(x - 84, top - 151, 174, 8)
  }
  bushes(c, -2560, -550, 400, 8)
  bushes(c, -1800, -547, 1260, 18)
  bushes(c, -2280, 237, 485, 10)
  for (let i = 0; i < 8; i++) {
    bushes(c, -1750 + i * 390, 260, 194, 4)
  }
  bushes(c, 1675, 260, eastEdge - 1675, 44)
  bushes(c, 3710, -90, 408, 8)
  // Arch the walk surface by the same amount as Shiro's feet.
  deck.width = bridge[2] - bridge[0]
  deck.height = 210
  const d = deck.getContext('2d')
  for (let x = 0; x < deck.width; x++) {
    d.drawImage(art.paving, x * 2, 0, 2, 192, x, 82 - bridgeHeight(bridge[0] + x, 0), 1, 128)
  }
}

function sky(time) {
  const scale = Math.max(innerWidth / 1260, innerHeight / 760 * 1.4)
  const dx = clamp(camera.x * .105, -126, 126)
  const dy = clamp(camera.y * .094 + 48, 0, 120)
  ctx.drawImage(art.sky, innerWidth / 2 - (768 + dx) * scale, -dy * scale, 1536 * scale, 864 * scale)
  const blend = clamp((1 - camera.scale / zoom(0)) * 1.8, 0, 1)
  if (blend > .01) {
    ctx.globalAlpha = blend
    ctx.drawImage(art.sea, innerWidth / 2 - (768 + dx) * scale, -dy * scale, 1536 * scale, 864 * scale)
  }
  for (let i = 0; i < 14; i++) {
    const x = (noise(i) * (innerWidth + 800) + time * (5 + i) - camera.x * .1 + 400) %
      (innerWidth + 800) - 600
    ctx.globalAlpha = .28
    ctx.drawImage(art.cloud, x, innerHeight * noise(i * 7) - 40, 510, 200)
  }
  ctx.globalAlpha = 1
}

function falls(time, inView) {
  for (const [x, y, w, h] of [[-1150, 220, 87, 550], [1320, -520, 340, 1270], [1922, 220, 67, 510]]) {
    if (!inView(x - 235, y, w + 470, h + 345)) continue
    const g = ctx.createLinearGradient(x, y, x, y + h)
    g.addColorStop(0, '#597993')
    g.addColorStop(.5, '#a9dbeb')
    g.addColorStop(1, 'transparent')
    ctx.fillStyle = g
    ctx.fillRect(x, y, w, h)
    ctx.globalAlpha = .88
    const count = Math.ceil(w / 100)
    for (let i = 0; i < count; i++) {
      ctx.drawImage(art.fall, x + (i - .32) * w / count, y, w / count * 1.6, h * (.79 + .21 * noise(i)))
    }
    ctx.globalAlpha = 1
    for (let i = 0; i < 120; i++) {
      const f = (noise(i * 13) + time * (210 + noise(i) * 200) / h) % 1
      const px = x + w * noise(i * 3)
      const py = y + f * h
      if (!inView(px, py, 5, 70)) continue
      ctx.fillStyle = `rgba(255,247,217,${(1 - f) * .65})`
      ctx.fillRect(px, py, 1 + noise(i) * 4, 6 + noise(i * 5) * 64)
    }
    ctx.drawImage(art.cloud, x - 235, y + h * .5, w + 430, 345)
  }
  ctx.drawImage(art['stone-bridge'], bridge[0] - 36, -222, 412, 265)
  ctx.drawImage(deck, bridge[0], -146)
}

function leafPile(pile) {
  const elapsed = state.burn?.target === pile ? state.burn.elapsed : 0
  const ash = charred(pile) ? 1 : clamp((elapsed - 1) / 1.1, 0, 1)
  ctx.save()
  ctx.translate(pile.x, pile.y - elevation(pile.x, pile.y))
  glow(ctx, 0, 3, 67, 29, '#361b12ef')
  if (ash) {
    ctx.globalAlpha = ash
    glow(ctx, 0, 0, 54, 25, '#21151aff')
    ctx.textAlign = 'center'
    ctx.font = 'bold 34px serif'
    ctx.fillStyle = '#ffe39a'
    ctx.fillText('★', 0, 10)
  }
  for (let i = 0; i < 15; i++) {
    const size = clamp(1 - ash * 2 + noise(i) * .95, 0, 1)
    if (!size) continue
    ctx.save()
    ctx.globalAlpha = size
    ctx.translate((noise(3 * i) - .5) * 62, (noise(7 * i) - .5) * 25 - 4)
    ctx.rotate(i * 2.4)
    ctx.scale(size, size)
    ctx.fillStyle = ['#df6226', '#ffbc42', '#b3421c', '#eb9430'][i % 4]
    ctx.strokeStyle = '#74341b'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(-18, 0)
    ctx.quadraticCurveTo(-3, -17, 19, 0)
    ctx.quadraticCurveTo(0, 17, -18, 0)
    ctx.fill()
    ctx.lineTo(11, 0)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}

function sunlight({ x, y, target, elapsed, duration, effect }) {
  y -= target ? elevation(target.x, target.y) : elevation(x, y)
  // Lens centre in the crouching sprite, relative to the grounded feet.
  const lensX = player.x - 31 * player.face
  const lensY = player.y - elevation(player.x, player.y) - 49
  const angle = Math.atan2(y - lensY, x - lensX)
  const dx = Math.sin(angle) * 9
  const dy = Math.cos(angle) * 9
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = clamp(Math.min(elapsed * 6, (Math.min(duration, 1.45) - elapsed) * 5), 0, 1)
  glow(ctx, lensX, lensY, 30, 30, '#ffd663')
  ctx.beginPath()
  ctx.moveTo(lensX - dx, lensY + dy)
  ctx.lineTo(lensX + dx, lensY - dy)
  ctx.lineTo(x, y)
  ctx.fillStyle = '#ffce6599'
  ctx.fill()
  glow(ctx, x, y, 20, 16, '#fffad8')
  ctx.translate(x, y)
  ctx.globalAlpha = clamp(Math.min((elapsed - .48) * 4, (duration - elapsed) * 3), 0, 1)
  if (effect === 'steam') {
    for (let i = 0; i < 9; i++) {
      const rise = (elapsed + i / 9) % 1
      glow(ctx, Math.sin(i + elapsed * 4) * 18, -rise * 86, 14 + rise * 12, 23, '#d7efff72')
    }
  }
  if (effect === 'glint' || effect === 'steam') {
    ctx.restore()
    return
  }
  if (effect !== 'ash') ctx.scale(.55, .55)
  glow(ctx, 0, -16, 82, 72, '#ff6118b8')
  for (let i = 0; i < 26; i++) {
    const rise = (elapsed * (1.6 + noise(i)) + i * .37) % 1
    const drift = (noise(i * 5) - .5) * 62 + Math.sin(i + elapsed * 9) * 6
    const r = (1 - rise) * 10
    glow(ctx, drift, -rise * 58, r, r * 2.3, '#ff7318')
    ctx.fillStyle = '#ffb94a'
    ctx.fillRect(drift + rise * 15, -rise * 86, 2, 3)
  }
  ctx.restore()
}

function walkingSprite(ctx, p, image, w, h) {
  const step = Math.sin(p.patrol.stride * Math.PI * 2)
  const bob = Math.abs(step) * (p.art === 'judge' ? 2 : 4)
  ctx.rotate(step * .026)
  ctx.translate(0, -bob)
  if (p.art === 'judge') {
    ctx.drawImage(image, -w / 2, -h, w, h)
    return
  }
  // Keep the painted upper body intact; alternate the lift below the hem.
  const legs = Math.round(image.height * .16)
  const length = h * legs / image.height
  ctx.drawImage(image, 0, 0, image.width, image.height - legs, -w / 2, -h, w, h - length)
  for (let side = 0; side < 2; side++) {
    const lift = Math.max(0, step * (side ? 1 : -1)) * 7
    ctx.drawImage(image, side * image.width / 2, image.height - legs, image.width / 2, legs,
      (side - 1) * w / 2, -length - .5, w / 2, length + .5 + bob - lift)
  }
}

function sprite(p, time, brush) {
  const ctx = brush ?? canvas.getContext('2d')
  const hero = p === player
  const actor = hero || p.patrol
  const image = art[p.art]
  const h = hero ? (p.art === 'shiro-inspect' ? 113 : 167) : height(p)
  const w = hero && p.moving ? 110 : hero ? h * image.width / image.height : p.width
  const y = p.y - (hero ? bridgeHeight(p.x, p.y) : 0)
  // Lift the sprite only; the shadow, collision point and camera stay on the ground.
  const lift = hero ? 4 * p.jump * (1 - p.jump) : 0
  ctx.save()
  if (!brush) ctx.translate(p.x, y)
  if (!brush && p.art !== 'rope-rail' && !p.art.startsWith('lantern-')) {
    const radius = hero ? 45 - lift * 13 : w * .64
    glow(ctx, -radius * .2, -5, radius * 1.25, Math.min(52, radius * .34), '#281721cd')
    glow(ctx, -radius * .85, 5, radius * 1.48, Math.min(40, radius * .32), '#39223c8a')
  }
  if (!brush && !hero && player.y < p.y && player.y > p.y - h &&
      Math.abs(player.x - p.x) < w * .46 && h > 115) ctx.globalAlpha = .42
  if (lift) {
    if (!brush) ctx.translate(0, -96 * lift)
    ctx.scale(p.face, 1)
    ctx.rotate((.5 - p.jump) * .24)
    ctx.drawImage(art['shiro-run'], -55, -152, 110, 159)
    ctx.restore()
    return
  }
  if (hero && (p.moving || (p.art === 'shiro-idle' && !p.aimX))) {
    // 16 frames per stride: right (mirrored for left), front, back, running profile.
    const frame = p.moving ? Math.floor(p.stride * 16) % 16 : 0
    const row = p.moving ? p.row : p.aimY < 0 ? 2 : 1
    ctx.scale(p.face, 1)
    ctx.drawImage(art['shiro-steps'], frame * 240, row * 400, 240, 400, -55, -173, 110, 183)
    ctx.restore()
    return
  }
  if (actor) {
    ctx.translate(0, 4)
    if (hero) ctx.scale(p.face, 1)
    if (p.patrol?.moving) {
      walkingSprite(ctx, p, image, w, h)
      ctx.restore()
      return
    }
    const phase = hero ? 0 : p.patrol.stops[0][0]
    ctx.rotate(Math.sin(time * 2 + phase) * .008)
    ctx.scale(1, 1 + Math.sin(time * 3 + phase) * .008)
  }
  if (p.art === 'hydrangea-pot' && charred(p)) {
    ctx.filter = 'sepia(1) brightness(.7)'
    ctx.scale(1, .76)
  }
  ctx.drawImage(image, -w / 2, -h - (p.tabletop ? 72 : 0), w, h)
  if (!brush) spriteEffects(p, time)
  ctx.restore()
}

function spriteEffects(p, time) {
  if (p.mark && charred(p)) {
    glow(ctx, p.mark.x, p.mark.y, 28, 21, '#26110cf5')
    glow(ctx, p.mark.x - 6, p.mark.y + 2, 18, 14, '#180c0bee')
  }
  if (p.art === 'fountain') {
    ctx.fillStyle = '#f0ffffbb'
    for (let i = 0; i < 52; i++) {
      const f = (noise(i) + time * 1.7) % 1
      const x = (i % 2 ? 1 : -1) * (24 + 22 * noise(7 * i))
      ctx.fillRect(x + 9 * f * Math.sign(x), -143 + f * f * 83, 1.8, 2 + f * 5)
    }
  }
}

function light(time) {
  const night = clamp(Math.min(hour() - 17, 30 - hour()) / 3, 0, 1)
  const dusk = Math.max(0, 1 - Math.abs(hour() - 18) / 2)
  ctx.fillStyle = `rgba(248,108,33,${.055 + dusk * .22})`
  ctx.fillRect(0, 0, innerWidth, innerHeight)
  ctx.fillStyle = `rgba(19,26,78,${night * .67})`
  ctx.fillRect(0, 0, innerWidth, innerHeight)
  ctx.globalCompositeOperation = 'lighter'
  for (const p of props) {
    if (!p.art.includes('lantern')) continue
    const pos = project(p.x, p.y - elevation(p.x, p.y) - height(p) * .55)
    const size = camera.scale * (100 + 86 * night + Math.sin(time * 4 + p.x) * 5)
    if (pos.x < -size || pos.x > innerWidth + size || pos.y < -size || pos.y > innerHeight + size) continue
    glow(ctx, pos.x, pos.y, size, size, `rgba(255,143,46,${.3 + .42 * night})`)
  }
  ctx.globalCompositeOperation = 'source-over'
  const edge = ctx.createRadialGradient(innerWidth / 2, innerHeight * .43, innerHeight * .23,
    innerWidth / 2, innerHeight / 2, Math.hypot(innerWidth, innerHeight) * .54)
  edge.addColorStop(0, 'transparent')
  edge.addColorStop(1, '#33162965')
  ctx.fillStyle = edge
  ctx.fillRect(0, 0, innerWidth, innerHeight)
}

export function draw(time, dt, target) {
  const overview = camera.level === 2
  const ease = 1 - Math.exp(-dt * 7)
  const lift = elevation(player.x, player.y)
  const room = state.inside?.room
  const pan = Math.max(0, 508 - innerWidth / (2 * camera.scale))
  const focusX = room ? clamp(player.x, -pan, pan) : overview ? (eastEdge - 2590) / 2 : player.x
  const streetY = player.y - lift - 120
  const tilt = camera.level === 1 ? towerView() : 0
  const focusY = room ? -80 : overview ? (outdoors ? -525 : -421) : streetY + (-560 - streetY) * tilt
  camera.x += (focusX - camera.x) * ease
  camera.y += (focusY - camera.y) * ease
  camera.scale += (zoom() - camera.scale) * ease
  const halfW = innerWidth / (2 * camera.scale)
  const halfH = innerHeight / (2 * camera.scale)
  const inView = (x, y, w, h) => x <= camera.x + halfW && x + w >= camera.x - halfW &&
    y <= camera.y + halfH && y + h >= camera.y - halfH
  ctx.setTransform(canvas.width / innerWidth, 0, 0, canvas.height / innerHeight, 0, 0)
  if (room) {
    ctx.fillStyle = '#251b21'
    ctx.fillRect(0, 0, innerWidth, innerHeight)
  } else if (outdoors) {
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    outdoors.draw(camera, time)
  } else sky(time)
  ctx.save()
  ctx.translate(innerWidth / 2, innerHeight / 2)
  ctx.scale(camera.scale, camera.scale)
  ctx.translate(-camera.x, -camera.y)
  if (room) {
    ctx.drawImage(interior, -520, -440)
    if (room.art === 'clock-tower') towerClock(ctx, state.minutes)
  }
  else {
    if (!outdoors) {
      ctx.drawImage(street, -2750, -1320)
      falls(time, inView)
    }
    for (const pile of leaves) {
      if (inView(pile.x - 70, pile.y - elevation(pile.x, pile.y) - 40, 140, 80)) leafPile(pile)
    }
  }
  if (target) {
    ctx.strokeStyle = '#fff5c4'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(target.x, target.y - elevation(target.x, target.y), 20, 9, 0, 0, 7)
    ctx.stroke()
  }
  if (!room && outdoors) {
    for (const p of props) {
      if (!p.mark && p.art !== 'fountain') continue
      ctx.save()
      ctx.translate(p.x, p.y - elevation(p.x, p.y))
      spriteEffects(p, time)
      ctx.restore()
    }
  } else {
    const objects = room ? [...room.props, player] : sorted
    objects.sort((a, b) => (a.sortY ?? a.y) - (b.sortY ?? b.y))
    for (const p of objects) {
      if (p !== player && (Math.abs(camera.x - p.x) > halfW + p.width * 1.5 ||
          p.y + 60 < camera.y - halfH || p.y - height(p) - 72 > camera.y + halfH)) continue
      if (visible(p)) sprite(p, time)
    }
  }
  if (state.burn) sunlight(state.burn)
  if (room) {
    ctx.restore()
    return
  }
  if (!outdoors) ctx.drawImage(art['stone-bridge'], bridge[0] - 36, -92, 412, 265)
  for (let i = 0; i < 20; i++) {
    const x = -2020 + i * 320 + Math.sin(time * .12 + i) * 58
    const y = 290 + 170 * noise(i)
    if (inView(x, y, 720, 520)) ctx.drawImage(art.cloud, x, y, 720, 520)
  }
  for (let i = 1; i < 165; i++) {
    const x = (noise(i * 7) * (eastEdge + 2700) + time * (27 + i % 20)) % (eastEdge + 2700) - 2630
    const y = (noise(i) * 1550 + time * 31) % 1550 - 1250
    if (!inView(x - 11, y - 5, 22, 10)) continue
    ctx.fillStyle = i % 3 ? '#ffebadc9' : '#ffc3b9'
    ctx.beginPath()
    ctx.ellipse(x + Math.sin(time + i) * 27, y, 2 + i % 4, 1.8, time + i, 0, 7)
    ctx.fill()
  }
  ctx.restore()
  light(time)
  if (overview) {
    const pos = project(player.x, player.y - lift - 200)
    ctx.font = '24px serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fff1a4'
    ctx.fillText('★', pos.x, pos.y)
  }
}
