// Coordinates are projected pixels. Sprites stand on (x, y); only their feet block movement.
export const land = [
  [-1770, -170, 1320, 230], // shopping street
  [580, -320, 1320, 230],  // plaza
  [850, -725, 2040, -520], // hill
  [1660, -235, 2130, 230], // school
]
export const stairs = [1090, -520, 1290, -320]
export const bridge = [1320, -40, 1660, 40]
const floor = [...land, stairs, bridge]
export const bridgeHeight = (x, y) => y < -300 || x <= bridge[0] || x >= bridge[2] ? 0 :
  82 * Math.sin(Math.PI * (x - bridge[0]) / (bridge[2] - bridge[0]))

export const props = []
export const sites = []
function place(art, x, y, width, depth = 0, solidWidth = width * .8) {
  const prop = { art, x, y, width, depth, solidWidth }
  props.push(prop)
  return prop
}
function site(id, verb, prop, x = prop.x, y = prop.y + 64) {
  sites.push({ id, verb, prop, x, y })
}

place('tea-shop', -1490, -105, 498, 125)
place('general-store', -996, -102, 540, 125)
export const bakery = place('bakery', -456, -96, 558, 130)
place('barrel', -1230, -72, 82, 40)
place('bread-crate', -603, -32, 120, 48)
place('lantern-flower', -677, -214, 41).sortY = -95
place('lantern-festival', -1128, -234, 41).sortY = -101
site('bakery', 'Talk', place('yumi', -440, -35, 72, 22), -360, -10)
site('west', 'Rest', place('stone-bench', -872, 153, 176, 42), -872, 68)
site('edge', 'Look', place('stone-lantern', -102, -132, 72, 45))
site('east', 'Rest', place('stone-bench', 262, -107, 179, 48))
site('aoi', 'Talk', place('aoi', 168, -25, 56, 20), 91, 10)
place('treehouse', 653, -162, 646, 115, 205)
site('board', 'Read', place('notice-board', 478, -42, 192, 44))
site('fountain', 'Look', place('fountain', 922, -19, 268, 100))
site('cat', 'Look', place('judge', 777, 80, 54, 20))
place('torii', 1055, -563, 311)
place('shrine', 1388, -672, 488, 80)
place('clock-tower', 1843, -642, 323, 115)
site('hoshi', 'Talk', place('hoshi', 1477, -570, 65, 20), 1390, -560)
site('tokita', 'Talk', place('tokita', 1751, -562, 78, 20), 1660, -560)
site('school', 'Look', place('school', 1895, -112, 535, 150))
for (const x of [-1700, -1290, -711, -244, 371, 592, 1972]) {
  place('hydrangea-pot', x, -64, 96, 36, 50)
}
for (const x of [-1630, -950, -330, 356, 1052, 1810, 2040]) {
  place('stone-lantern', x, 223, 72)
  place('hydrangea-pot', x - 65, 243, 104)
}
for (const [from, to, y] of [
  [-1770, 1320, 230], [1660, 2130, 230], [-217, 560, -155],
  [850, 1090, -520], [1290, 2040, -520],
]) {
  const count = Math.round((to - from) / 222)
  const w = (to - from) / count
  for (let i = 0; i < count; i++) place('rope-rail', from + w * (i + .5), y, w * 1.23)
}

export function walkable(x, y) {
  if (!floor.some(([l, t, r, b]) => x >= l && x <= r && y >= t && y <= b)) return false
  // Keep feet inside the railings and away from exposed ledges.
  if (y > 184 || x < -1735 || x > 2100 || (x < 580 && y < -135)) return false
  if (y < -320 && y >= -550 && (x < stairs[0] || x > stairs[2])) return false
  return !props.some(p => p.depth && p.art !== 'judge' &&
    Math.abs(x - p.x) < p.solidWidth / 2 + 14 && y < p.y + 9 && y > p.y - p.depth)
}

// A small shared walk grid lets a tap route around the fountain or across the bridge.
const grid = new Map()
const key = (x, y) => y * 10000 + x
for (let y = -720; y <= 180; y += 20) {
  for (let x = -1720; x <= 2100; x += 20) {
    if (walkable(x, y)) grid.set(key(x, y), { x, y })
  }
}
export const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.45)
export function route(start, goal) {
  const first = [...grid.values()].reduce((a, b) => distance(a, start) < distance(b, start) ? a : b)
  const queue = [first]
  const parent = new Map([[first, null]])
  let closest = first
  for (const cell of queue) {
    if (distance(cell, goal) < distance(closest, goal)) closest = cell
    if (distance(closest, goal) < 10) break
    const id = key(cell.x, cell.y)
    for (const offset of [key(20, 0), key(-20, 0), key(0, 20), key(0, -20)]) {
      const next = grid.get(id + offset)
      if (!next || parent.has(next)) continue
      parent.set(next, cell)
      queue.push(next)
    }
  }
  const path = []
  for (let p = closest; p; p = parent.get(p)) path.push(p)
  return path.reverse()
}

export const state = {
  player: { x: 0, y: 28, art: 'shiro-idle', face: 1, stride: 0, moving: false },
  minutes: 6 * 60 + 58, clues: new Map(), solved: false,
}
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const clock = () => {
  const minutes = Math.floor(state.minutes)
  const pad = n => String(n).padStart(2, '0')
  return `${days[Math.floor(minutes / 1440) % 7]} ${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`
}
export const hour = () => state.minutes % 1440 / 60
export const bakeryOpen = () => hour() >= 7 && hour() < 18
export const visible = p => (p.art !== 'judge' || (hour() >= 12 && hour() < 12 + 40 / 60)) &&
  (p.art !== 'yumi' || bakeryOpen())
export const available = s => s.id === 'bakery' || visible(s.prop)

export function investigate(id) {
  const { clues } = state
  function note(text) {
    if (!clues.has(id)) clues.set(id, { text, time: clock() })
  }
  switch (id) {
    case 'edge':
      note('A cloud went under the railing.')
      return ['Shiro', 'That cloud just went UNDER my shoes. Yesterday there was a bus stop down there.']
    case 'bakery':
      if (!bakeryOpen()) return ['Bakery', 'Open from seven to six. The sign says, “Our prices are staying right where they are.”']
      note('Bread on time. Bus stop missing.')
      return ['Ms. Yumi', 'The bus stop? Oh, we left it down below. The bread still rose at seven, though. Would you like a roll?']
    case 'aoi':
      if (state.solved) return ['Aoi', 'I put the little star in your notebook. Don’t use it as a bookmark. It’s still warm.']
      if (!clues.has('edge')) return ['Aoi', 'Shiro, look over the railing by that stone lantern. Where did our bus stop go?']
      if (!clues.has('bakery')) return ['Aoi', 'Ms. Yumi takes that bus. She’s outside the bakery from seven to six. We can wait on the bench.']
      state.solved = true
      return ['Aoi', 'So the ground didn’t disappear. We went up! Look what fell out of the cloud… a tiny star. Our first case, solved!']
    case 'east':
    case 'west': {
      const next = [7, 12, 15, 18, 21, 30].find(h => h > hour())
      state.minutes = Math.floor(state.minutes / 1440) * 1440 + next * 60
      return ['Shiro', `${clock()}. I was keeping watch. With my eyes shut.`]
    }
    case 'board': return ['Town notice', 'Lost: one bus stop. Found: extra sky. Please direct all enquiries to the clock tower, up the plaza steps.']
    case 'fountain': return ['Shiro', 'I count six coins and a tiny wet paw print. Judge always comes here for lunch at noon.']
    case 'cat': return ['Judge', '… Mrrp.']
    case 'hoshi': return ['Mrs. Hoshi', 'Stars get homesick too, you know. Especially the ones that land in little towns.']
    case 'tokita': return ['Mr. Tokita', 'Missing ground? Hmph. I keep the time. Nobody asked me to keep the ground.']
    case 'school': return ['Shiro', 'We’re a mile above the clouds and they STILL want a note for being late.']
  }
}
