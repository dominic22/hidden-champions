import { bridge, bridgeHeight, hour, land, props, stairs, state, visible } from './world.mjs'

const art = {}
const extras = ['sky', 'sea', 'bush', 'cloud', 'cliff', 'fall', 'paving', 'stone-bridge',
  'shiro-idle', 'shiro-side', 'shiro-back', 'shiro-front', 'shiro-run', 'shiro-inspect', 'shiro-think']
const street = document.createElement('canvas')
const deck = document.createElement('canvas')
const canvas = document.querySelector('#town')
const ctx = canvas.getContext('2d', { alpha: false })
export const camera = { x: 0, y: -92, scale: 1, level: 0 }
const { player } = state
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const noise = i => Math.sin(7852.7 * i) * .5 + .5
const height = p => p.width * art[p.art].height / art[p.art].width
const sorted = [...props, player]
const people = new Set(['yumi', 'aoi', 'tokita', 'hoshi', 'judge'])

export async function prepare() {
  await Promise.all([...new Set([...extras, ...props.map(p => p.art)])].map(async name => {
    const image = new Image()
    image.src = `./art/${name}.webp`
    await image.decode()
    art[name] = image
  }))
  paintStreet()
  resize()
}

function resize() {
  const ratio = Math.min(2, devicePixelRatio)
  canvas.width = innerWidth * ratio
  canvas.height = innerHeight * ratio
  camera.scale = zoom()
}
window.addEventListener('resize', resize)

function zoom(level = camera.level) {
  const normal = Math.min(innerHeight / 760, innerWidth / 600)
  return [normal, normal * .56, Math.min(innerWidth / 4460, innerHeight / 2100)][level]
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
  return Math.abs(point.x - p.x) < Math.max(34, p.width / 2) &&
    point.y <= p.y + 12 && point.y >= p.y - height(p)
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

// Bake the painted surfaces once. The same rectangles define collision in world.mjs.
function paintStreet() {
  street.width = 4250
  street.height = 1850
  const c = street.getContext('2d')
  c.translate(1900, 950)
  for (const [l, t, r, b] of [land[2], land[0], land[3]]) {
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
  c.save()
  c.beginPath()
  for (const [l, t, r, b] of land) c.rect(l, t, r - l, b - t)
  c.clip()
  c.fillStyle = c.createPattern(art.paving, 'repeat')
  c.scale(.61, .58)
  c.fillRect(-3000, -1300, 6600, 1800)
  c.scale(1 / .61, 1 / .58)
  const light = c.createLinearGradient(0, -176, 0, 255)
  light.addColorStop(0, '#592d2566')
  light.addColorStop(.5, '#ffba5b22')
  light.addColorStop(1, '#25182d99')
  c.fillStyle = light
  c.fillRect(-1800, -750, 4000, 1000)
  // Shade from the eaves, foliage and foreground rail, with sunlit gaps.
  c.fillStyle = '#281b3566'
  for (const x of [-1680, -1220, -680, 690, 1880]) {
    c.beginPath()
    c.moveTo(x - 260, -200)
    c.lineTo(x + 235, -200)
    c.lineTo(x + 70, 6)
    c.lineTo(x - 480, 96)
    c.fill()
  }
  for (let i = 0; i < 770; i++) {
    const x = noise(i * 3) * 4000 - 1800
    const y = 200 - noise(i * 11) * 150 + 80 * Math.sin(x / 127)
    glow(c, x, y, 18 + noise(i) * 55, 14, '#26163342')
  }
  for (let i = 0; i < 1500; i++) {
    const x = noise(i * 2) * 4000 - 1800
    const y = noise(i * 7) * 1020 - 760
    c.fillStyle = ['#ffda80', '#8f592f', '#896637', '#fff2bc'][i % 4]
    c.beginPath()
    c.ellipse(x, y, 1 + noise(i) * 5, 1.6, noise(i * 5) * 2 - 1, 0, 7)
    c.fill()
  }
  c.restore()
  for (const x of [850, 1290]) bushes(c, x, -335, x === 850 ? 209 : 685, 8)
  const [l, t, r, b] = stairs
  for (let y = t; y < b; y += 20) {
    c.drawImage(art.paving, (y + 520) * 3, 0, 410, 63, l, y, r - l, 20)
    c.fillStyle = '#452d2c99'
    c.fillRect(l, y + 10, r - l, 10)
    c.fillStyle = '#ffe6b4aa'
    c.fillRect(l, y + 8, r - l, 2)
  }
  for (let i = 0; i < 8; i++) {
    bushes(c, -1750 + i * 390, 260, 194, 4)
  }
  bushes(c, 1675, 260, 400, 8)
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

function falls(time) {
  for (const [x, y, w, h] of [[-1150, 220, 87, 550], [1320, -520, 340, 1270], [1922, 220, 67, 510]]) {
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
      ctx.fillStyle = `rgba(255,247,217,${(1 - f) * .65})`
      ctx.fillRect(x + w * noise(i * 3), y + f * h, 1 + noise(i) * 4, 6 + noise(i * 5) * 64)
    }
    ctx.drawImage(art.cloud, x - 235, y + h * .5, w + 430, 345)
  }
  ctx.drawImage(art['stone-bridge'], bridge[0] - 36, -222, 412, 265)
  ctx.drawImage(deck, bridge[0], -146)
}

function sprite(p, time) {
  const hero = p === player
  const actor = hero || people.has(p.art)
  const image = art[p.art]
  const h = hero ? (p.art === 'shiro-inspect' ? 113 : 167) : height(p)
  const w = hero ? h * image.width / image.height : p.width
  const y = p.y - (hero ? bridgeHeight(p.x, p.y) : 0)
  ctx.save()
  ctx.translate(p.x, y)
  if (p.art !== 'rope-rail' && !p.art.startsWith('lantern-')) {
    const radius = hero ? 45 : w * .64
    glow(ctx, -radius * .2, -5, radius * 1.25, Math.min(52, radius * .34), '#281721cd')
    glow(ctx, -radius * .85, 5, radius * 1.48, Math.min(40, radius * .32), '#39223c8a')
  }
  if (!hero && player.y < p.y && player.y > p.y - h &&
      Math.abs(player.x - p.x) < w * .46 && h > 115) ctx.globalAlpha = .42
  if (actor) {
    const walk = hero && p.moving
    ctx.translate(0, 4 - (walk ? Math.abs(Math.sin(p.stride)) * 9 : 0))
    if (hero) ctx.scale(p.face, 1)
    ctx.rotate(walk ? Math.sin(p.stride) * .05 : Math.sin(time * 2 + p.x) * .008)
    ctx.scale(1, 1 + Math.sin(time * 3 + p.x) * .008)
  }
  ctx.drawImage(image, -w / 2, -h, w, h)
  if (p.art === 'fountain') {
    ctx.fillStyle = '#f0ffffbb'
    for (let i = 0; i < 52; i++) {
      const f = (noise(i) + time * 1.7) % 1
      const x = (i % 2 ? 1 : -1) * (24 + 22 * noise(7 * i))
      ctx.fillRect(x + 9 * f * Math.sign(x), -143 + f * f * 83, 1.8, 2 + f * 5)
    }
  }
  ctx.restore()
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
    const pos = project(p.x, p.y - height(p) * .55)
    const size = camera.scale * (100 + 86 * night + Math.sin(time * 4 + p.x) * 5)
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
  const lift = bridgeHeight(player.x, player.y)
  camera.x += ((overview ? 162 : player.x) - camera.x) * ease
  camera.y += ((overview ? -200 : player.y - lift - 120) - camera.y) * ease
  camera.scale += (zoom() - camera.scale) * ease
  ctx.setTransform(canvas.width / innerWidth, 0, 0, canvas.height / innerHeight, 0, 0)
  sky(time)
  ctx.save()
  ctx.translate(innerWidth / 2, innerHeight / 2)
  ctx.scale(camera.scale, camera.scale)
  ctx.translate(-camera.x, -camera.y)
  ctx.drawImage(street, -1900, -950)
  falls(time)
  if (target) {
    ctx.strokeStyle = '#fff5c4'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(target.x, target.y - bridgeHeight(target.x, target.y), 20, 9, 0, 0, 7)
    ctx.stroke()
  }
  sorted.sort((a, b) => (a.sortY ?? a.y) - (b.sortY ?? b.y))
  for (const p of sorted) {
    if (p !== player && Math.abs(camera.x - p.x) > innerWidth / camera.scale / 2 + p.width) continue
    if (visible(p)) sprite(p, time)
  }
  ctx.drawImage(art['stone-bridge'], bridge[0] - 36, -92, 412, 265)
  for (let i = 0; i < 14; i++) {
    const x = -2020 + i * 320 + Math.sin(time * .12 + i) * 58
    ctx.drawImage(art.cloud, x, 290 + 170 * noise(i), 720, 520)
  }
  for (let i = 1; i < 120; i++) {
    const x = (noise(i * 7) * 4230 + time * (27 + i % 20)) % 4230 - 1850
    const y = (noise(i) * 1250 + time * 31) % 1250 - 950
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
