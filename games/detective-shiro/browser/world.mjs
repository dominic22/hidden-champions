// Coordinates are projected pixels. Sprites stand on (x, y); only their feet block movement.
export const eastEdge = 4150
export const land = [
  [-2300, -170, 1320, 230], // shopping street
  [580, -320, 1320, 230],  // plaza
  [850, -725, 3000, -520], // hill
  [1660, -235, eastEdge, 230], // school and East Market
  [-2590, -1110, -432, -550], // Old Town
]
export const stairs = [1090, -520, 1290, -320]
export const westSteps = [-2120, -550, -1880, -170]
export const marketSteps = [2410, -520, 2610, -235]
export const skywalk = [-432, -710, 850, -588]
export const bridge = [1320, -40, 1660, 40]
const floor = [...land, stairs, westSteps, marketSteps, bridge, skywalk]
export const bridgeHeight = (x, y) => y < -300 || x <= bridge[0] || x >= bridge[2] ? 0 :
  82 * Math.sin(Math.PI * (x - bridge[0]) / (bridge[2] - bridge[0]))

export const props = []
export const sites = []
function place(art, x, y, width, depth = 0, solidWidth = width * .8) {
  const prop = { art, x, y, width, depth, solidWidth }
  props.push(prop)
  return prop
}
function site(id, verb, prop, x = prop.x, y = prop.y + 64, line) {
  sites.push({ id, verb, prop, x, y, line })
}

// Each stop is [x, y, seconds to linger]. The last leg returns to the first stop.
const walkers = []
function walker(id, art, width, speed, stops, line) {
  const [x, y, wait] = stops[0]
  const prop = place(art, x, y, width, 20)
  prop.patrol = { stops, speed, next: 1, wait, stride: 0, moving: false }
  const actor = {
    id, verb: art === 'judge' ? 'Look' : 'Talk', prop, line,
    get x() { return prop.x },
    get y() { return prop.y },
  }
  walkers.push(actor)
  sites.push(actor)
}

function makeRoom(art, title, accent, object, line) {
  const tabletop = object.startsWith('prop-')
  const item = { art: object, x: 200, y: 0, width: tabletop ? 74 : 124, depth: 54, solidWidth: 112, tabletop }
  const exit = { art: 'exit', x: 0, y: 222, width: 178 }
  return {
    title, accent, art,
    props: [item, { art: 'hydrangea-pot', x: 395, y: -86, width: 110, depth: 65, solidWidth: 64 }],
    sites: [
      { id: 'inspect', verb: 'Look', prop: item, x: 120, y: 40, line },
      { id: 'exit', verb: 'Leave', prop: exit, x: 0, y: 200 },
    ],
  }
}

function building(art, x, y, width, depth, title, accent, object, line, doorX = x, solidWidth) {
  const prop = place(art, x, y, width, depth, solidWidth)
  const room = makeRoom(art, title, accent, object, line)
  const door = { id: art, verb: 'Enter', prop, x: doorX, y: y + 52, room }
  sites.push(door)
  return door
}

building('tea-shop', -1490, -105, 498, 125, 'Cloud Tea House', '#566e47', 'barrel',
  'A crate of mountain tea. The label says “Grown at 900 metres.” We must be the first customers above the farm.')
building('general-store', -996, -102, 540, 125, 'General Store', '#435478', 'crate',
  'A shipment of umbrellas. Someone has crossed out “rain” and written “emergency landing”.')
building('bakery', -456, -96, 558, 130, 'Yumi’s Bakery', '#a95832', 'bread-crate',
  'The dough has risen right out of its bowl. Ms. Yumi’s recipe says, “Allow extra room on windy days.”', -530)
place('barrel', -1230, -72, 82, 40)
place('bread-crate', -603, -32, 120, 48)
place('lantern-flower', -677, -214, 41).sortY = -95
place('lantern-festival', -1128, -234, 41).sortY = -101
walker('yumi', 'yumi', 72, 61, [
  [-440, -35, 3], [-310, 12, 2], [-495, 66, 0], [-607, 24, 4],
])
site('west', 'Rest', place('stone-bench', -872, 153, 176, 42), -872, 68)
site('edge', 'Look', place('stone-lantern', -102, -132, 72, 45))
site('east', 'Rest', place('stone-bench', 262, -107, 179, 48))
walker('aoi', 'aoi', 56, 84, [
  [168, -25, 1], [295, -32, 2], [407, 52, 3], [250, 112, 0], [122, 61, 2],
])
building('treehouse', 653, -162, 646, 115, 'Shiro’s Detective Agency', '#496458', 'prop-magnifying-glass',
  'My first magnifying glass! I used it to solve the Case of the Missing Lens. It was in my pocket.', 690, 205)
site('board', 'Solve', place('notice-board', 478, -42, 192, 44))
site('fountain', 'Solve', place('fountain', 922, -19, 268, 100))
walker('cat', 'judge', 54, 113, [
  [777, 80, 2], [930, 40, 1], [1094, 78, 3], [896, 148, 0],
])
place('torii', 1055, -563, 311)
building('shrine', 1388, -672, 488, 80, 'Star Shrine', '#a73e2d', 'stone-lantern',
  'There’s a star-shaped hollow under the lantern. The stone is still warm.', 1320)
building('clock-tower', 1843, -642, 323, 115, 'Clock Tower', '#395968', 'prop-notebook',
  'The keeper’s log has a column for winding the clock at noon. The last tick mark is seven years old.')
walker('hoshi', 'hoshi', 65, 48, [
  [1477, -570, 4], [1320, -615, 2], [1150, -585, 4], [1340, -561, 0],
])
walker('tokita', 'tokita', 78, 57, [
  [1751, -562, 2], [1930, -590, 4], [1810, -610, 1], [1610, -586, 3],
])
building('school', 1895, -112, 535, 150, 'School Hill Classroom', '#407270', 'notice-board',
  'Today’s geography homework: draw the town on a map. I’m going to need a taller piece of paper.', 1840)

building('machiya', 2260, -118, 304, 130, 'Paper Kite Workshop', '#995840', 'crate',
  'The kites are tied to the floor. The label says, “In case the sky gets any closer.”').id = 'kite-shop'
building('tea-shop', 2834, -106, 408, 142, 'East Market • Tea Room', '#566e47', 'barrel',
  'The tea leaves are floating. They’re pointing to the tall pagoda next door.').id = 'market-tea'
building('general-store', 2210, -650, 354, 92, 'Hilltop Stationers', '#435478', 'prop-notebook',
  'A drawing of the hill steps. Someone counted every step twice, going up and coming down.').id = 'stationers'
site('market-sign', 'Read', place('notice-board', 2695, -575, 156, 35), 2590, -580,
  'Market Steps ↓   Paper kites to the west. Tea, Cloudwatch Tower and the sky garden to the east.')
site('garden-view', 'Look', place('torii', 3890, -118, 332), 3890, -50,
  'Every ribbon points up. Either the wind is blowing straight into the sky, or the town is sinking.')
site('market-rest', 'Rest', place('stone-bench', 3860, 139, 178, 40), 3860, 60)
for (const x of [2170, 2650, 3020, 3690, 4080]) {
  place('hydrangea-pot', x, -47, 94, 38, 50)
}
for (const x of [3814, 3966]) place('lantern-flower', x, -158, 38).sortY = -117
for (const x of [3750, 4020, 2870]) place('stone-lantern', x, x === 2870 ? -604 : -62, 86, 36)

export const cloudwatch = building('cloudwatch', 3370, -124, 550, 160,
  'Cloudwatch • 1F Lobby', '#8e4737', 'notice-board',
  'Visitor guide: 2F • Map archive. 3F • Signal room. 4F • Observatory. Above that, the open sky.', 3320)
cloudwatch.floors = [
  cloudwatch.room,
  makeRoom('archive', '2F • Map Archive', '#496879', 'prop-notebook',
    'A hand-drawn map of Soramachi. The streets are the same, but where the clouds should be, there’s a river.'),
  makeRoom('signals', '3F • Signal Room', '#805434', 'stone-lantern',
    'Three short flashes, then one long one. Someone on the next island is awake.'),
  makeRoom('observatory', '4F • Observatory', '#48466e', 'prop-magnifying-glass',
    'The astronomer’s lens has a paw print on it. Judge has been looking for the moon.'),
  makeRoom('rooftop', 'Cloudwatch • Rooftop', '#3f665e', 'stone-bench',
    'From up here I can see the roofs of the whole town. And there, far below the clouds… the missing bus stop!'),
]
for (const [level, room] of cloudwatch.floors.entries()) {
  if (level > 0) {
    const exit = room.sites.find(s => s.id === 'exit')
    exit.id = 'downstairs'
    exit.verb = 'Downstairs'
  }
  if (level < cloudwatch.floors.length - 1) {
    room.sites.push({ id: 'upstairs', verb: 'Upstairs', x: -320, y: 0,
      prop: { art: 'stairs', x: -320, y: 0, width: 196 } })
  }
}

building('machiya', -2290, -980, 404, 140, 'The Post House', '#9b3931', 'prop-notebook',
  'Every letter has the same new address: Soramachi, first cloud on the left.')
building('tofu-shop', -1670, -985, 478, 135, 'Old Town Tofu', '#40537c', 'barrel',
  'The tofu maker collects morning mist in these tubs. It tastes faintly of stars.')
walker('gardener', 'shopkeeper', 83, 66, [
  [-1310, -804, 3], [-1380, -886, 3], [-1610, -913, 2], [-1490, -740, 0], [-1180, -715, 4],
], 'The wind chimes went quiet just before we lifted off. Follow the lantern bridge east if you want to ask the keeper.')
site('garden', 'Rest', place('stone-bench', -895, -775, 190, 48))
site('wishes', 'Read', place('notice-board', -640, -979, 182, 49), -640, -910,
  'One wish is pinned upside down: “Please let the sky come a little closer.” Signed with a paw print.')
// Leave a clear spot to the right of each pile for Shiro to kneel.
export const leaves = [
  { art: 'leaves', x: -200, y: 60 },
  { art: 'leaves', x: 1100, y: 120 },
  { art: 'leaves', x: -1740, y: -720 },
  { art: 'leaves', x: 3010, y: 100 },
]
for (const pile of leaves) site('leaves', 'Burn', pile, pile.x + 100, pile.y - 20)
place('torii', -995, -936, 358)
for (const x of [-2450, -2180, -1370, -735, -500]) {
  place('hydrangea-pot', x, -940, 106, 38, 54)
  place('stone-lantern', x, -560, 72)
}
for (const x of [-2180, -1820]) place('stone-lantern', x, -122, 90, 45)
for (let x = -358; x < 850; x += 172) place('lantern-festival', x, -744, 39)
for (const x of [-1700, -1290, -711, -244, 371, 592, 1972]) {
  place('hydrangea-pot', x, -64, 96, 36, 50)
}
for (const x of [-1630, -950, -330, 356, 1052, 1810, 2040, 2390, 2870, 3210, 3580, 4090]) {
  place('stone-lantern', x, 223, 72)
  place('hydrangea-pot', x - 65, 243, 104)
}
for (const [from, to, y] of [
  [-2300, 1320, 230], [1660, eastEdge, 230], [-217, 560, -155],
  [850, 1090, -520], [1290, marketSteps[0], -520], [marketSteps[2], 3000, -520],
  [-2590, westSteps[0], -550], [westSteps[2], -432, -550],
  [skywalk[0], skywalk[2], skywalk[1]], [skywalk[0], skywalk[2], skywalk[3]],
]) {
  const count = Math.round((to - from) / 222)
  const w = (to - from) / count
  for (let i = 0; i < count; i++) place('rope-rail', from + w * (i + .5), y, w * 1.23)
}

export const state = {
  player: { x: 0, y: 28, art: 'shiro-idle', face: 1, aimX: 1, aimY: 0, stride: 0, moving: false, jump: 0 },
  minutes: 6 * 60 + 58, clues: new Map(), solved: false, inside: null, burn: null,
}
export const activeSites = () => state.inside?.room.sites ?? sites
export const location = () => {
  if (state.inside) return state.inside.room.title
  const { x, y } = state.player
  if (x >= marketSteps[0] && x <= marketSteps[2] && y < -235 && y > -550) return 'Market Steps'
  if (y < -320) return x < -432 ? 'Old Town' : x < 850 ? 'Lantern Bridge' : 'Shrine Hill'
  if (x > 2130) return x > 3650 ? 'Sky Garden' : 'East Market'
  return x > 1660 ? 'School' : x > 1320 ? 'Great Bridge' : x > 580 ? 'Fountain Plaza' :
    x < -205 ? 'Shopping Street' : 'Sky Edge'
}

export function walkable(x, y) {
  const room = state.inside?.room
  if (room) {
    if (Math.abs(x) > 420 || y < -120 || y > 200) return false
    if (state.inside.floors && room.art !== 'rooftop' && x < -210 && y < 0) return false
  } else {
    if (!floor.some(([l, t, r, b]) => x >= l && x <= r && y >= t && y <= b)) return false
    // Leave room for the railings except at stair landings.
    if (y > 184 || x < -2560 || x > eastEdge - 30) return false
    if (x < 580 && y >= -572 && y < -135 &&
        (x < westSteps[0] + 40 || x > westSteps[2] - 40)) return false
    if (x >= 580 && y >= -550) {
      const steps = x >= 1660 ? marketSteps : stairs
      if (y < steps[3] && (x < steps[0] + 32 || x > steps[2] - 32)) return false
    }
    if (x > skywalk[0] && x < skywalk[2] && y < -550 &&
        (y < skywalk[1] + 25 || y > skywalk[3] - 25)) return false
  }
  // Only fixed scenery belongs in the walk grid. Walkers yield to Shiro.
  return !(room?.props ?? props).some(p => p.depth && !p.patrol &&
    Math.abs(x - p.x) < p.solidWidth / 2 + 14 && y < p.y + 9 && y > p.y - p.depth)
}

// A small shared walk grid lets a tap route around the fountain or across the bridge.
const key = (x, y) => y * 10000 + x
function gridFor(left, top, right, bottom) {
  const grid = new Map()
  for (let y = top; y <= bottom; y += 20) {
    for (let x = left; x <= right; x += 20) {
      if (walkable(x, y)) grid.set(key(x, y), { x, y })
    }
  }
  return grid
}
const outside = gridFor(-2560, -1100, eastEdge - 30, 180)
let grid = outside

export function changeRoom(door, level = 0) {
  const spawn = door ? { x: 0, y: 68 } : state.inside
  state.inside = door?.floors ? { ...door, level, room: door.floors[level] } : door
  grid = door ? gridFor(-420, -120, 420, 200) : outside
  Object.assign(state.player, { x: spawn.x, y: spawn.y, face: 1, aimX: 1, aimY: 0, moving: false, art: 'shiro-idle' })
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

// Carry unused distance across grid points so speed doesn't depend on frame rate.
export function stepAlongPath(position, path, remaining) {
  while (path.length) {
    const next = path[0]
    const length = distance(position, next)
    if (length > remaining) {
      const fraction = remaining / length
      return {
        x: position.x + (next.x - position.x) * fraction,
        y: position.y + (next.y - position.y) * fraction,
      }
    }
    remaining -= length
    position = path.shift()
  }
  return position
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
export const charred = prop => prop.burnedOn === Math.floor(state.minutes / 1440)
export const available = s => s.id === 'leaves' ? !charred(s.prop) : s.id === 'bakery' || visible(s.prop)

export function advanceWalkers(dt, destination) {
  for (const actor of walkers) {
    const { prop } = actor
    const patrol = prop.patrol
    patrol.moving = false
    if (!visible(prop) || actor === destination || (!state.inside && distance(actor, state.player) < 110)) continue
    if (patrol.wait > 0) {
      patrol.wait -= dt
      continue
    }
    const [x, y, wait] = patrol.stops[patrol.next]
    const remaining = distance(prop, { x, y })
    const step = Math.min(remaining, patrol.speed * dt)
    patrol.moving = true
    patrol.stride = (patrol.stride + step / (prop.art === 'judge' ? 44 : 78)) % 1
    if (step === remaining) {
      prop.x = x
      prop.y = y
      patrol.wait = wait
      patrol.next = (patrol.next + 1) % patrol.stops.length
    } else {
      prop.x += (x - prop.x) * step / remaining
      prop.y += (y - prop.y) * step / remaining
    }
  }
}

export function aimGlass(dx, dy) {
  const length = Math.hypot(dx, dy * 1.45)
  if (!length) return
  state.player.aimX = dx / length
  state.player.aimY = dy / length
}

export function glassObjects() {
  const objects = state.inside?.room.props ?? [...props, ...leaves]
  return objects.filter(p => visible(p) && !(p.art === 'leaves' && charred(p)))
}

// Intersect a short ray on the walk plane with every visible footprint, including
// scenery that has no interaction prompt. Even an inert object blocks the beam.
export function glassTarget() {
  const { player } = state
  let reach = 260
  let target = null
  for (const p of glassObjects()) {
    const dx = p.x - player.x
    const dy = p.y - player.y
    const w = p.art === 'leaves' ? 49 : p.solidWidth / 2 + 10
    const h = p.art === 'leaves' ? 35 : 18
    const depth = p.depth || 0
    let near = 0
    let far = reach
    for (const [low, high, direction] of [
      [dx - w, dx + w, player.aimX], [dy - depth - h, dy + h, player.aimY],
    ]) {
      if (!direction) {
        if (low > 0 || high < 0) far = -1
      } else {
        near = Math.max(near, (direction > 0 ? low : high) / direction)
        far = Math.min(far, (direction > 0 ? high : low) / direction)
      }
    }
    // When already touching a footprint, ignore it if facing away.
    if (!near && dx * player.aimX + (dy - depth / 2) * player.aimY * 1.45 ** 2 <= 0) continue
    if (near <= far && near < reach) {
      reach = near
      target = p
    }
  }
  const x = player.x + player.aimX * reach
  const y = player.y + player.aimY * reach
  if (!target) return { x, y, target }
  const radius = (target.width || 0) * .32
  return {
    x: Math.max(target.x - radius, Math.min(target.x + radius, x)),
    y: target.y - (target.tabletop ? 100 : Math.min(radius, 60)),
    target,
  }
}

const scorchable = new Set(['barrel', 'crate', 'bread-crate', 'notice-board', 'treehouse',
  'tea-shop', 'general-store', 'bakery', 'school', 'machiya', 'tofu-shop', 'shrine',
  'clock-tower', 'torii', 'prop-notebook'])

export function focusGlass() {
  const { player } = state
  if (state.burn || hour() < 6 || hour() >= 18) return false
  const hit = glassTarget()
  const art = hit.target?.art
  let effect = 'glint'
  if (art === 'leaves') effect = 'ash'
  else if (art === 'fountain') effect = 'steam'
  else if (art === 'hydrangea-pot') effect = 'wilt'
  else if (scorchable.has(art)) effect = 'scorch'
  const duration = effect === 'glint' ? .65 : effect === 'ash' ? 2.5 : 1.5
  state.burn = { ...hit, effect, duration, elapsed: 0 }
  player.art = 'shiro-inspect'
  player.face = player.aimX > 0 ? -1 : 1
  return true
}

export function advanceBurn(dt) {
  const burn = state.burn
  burn.elapsed += dt
  if (burn.elapsed >= burn.duration) {
    if (['ash', 'scorch', 'wilt'].includes(burn.effect)) {
      burn.target.burnedOn = Math.floor(state.minutes / 1440)
      if (burn.effect === 'scorch') burn.target.mark = { x: burn.x - burn.target.x, y: burn.y - burn.target.y }
    }
    state.burn = null
    state.player.art = 'shiro-idle'
    state.player.face = state.player.aimX < 0 ? -1 : 1
  }
}

export function investigate(id) {
  const { clues } = state
  function note(key, text) {
    if (!clues.has(key)) clues.set(key, { text, time: clock() })
  }
  switch (id) {
    case 'glass':
      return ['Shiro', 'Moonlight won’t do it. I need sunshine for my magnifying glass. I can wait for morning on a bench.']
    case 'edge':
      note('edge', 'A cloud went under the railing.')
      return ['Shiro', 'That cloud just went UNDER my shoes. Yesterday there was a bus stop down there.']
    case 'yumi':
    case 'bakery':
      if (!bakeryOpen()) return ['Bakery', 'Open from seven to six. The sign says, “Our prices are staying right where they are.”']
      note('bakery', 'Bread on time. Bus stop missing.')
      return ['Ms. Yumi', 'The bus stop? Oh, we left it down below. The bread still rose at seven, though. Would you like a roll?']
    case 'aoi':
      if (state.solved) return ['Aoi', 'I put the star in your notebook. Have you seen the other cases? The notice board and fountain are just past that bench.']
      if (!clues.has('edge')) return ['Aoi', 'Shiro, look over the railing by that stone lantern. Where did our bus stop go?']
      if (!clues.has('bakery')) return ['Aoi', 'Ms. Yumi takes that bus. She’s outside the bakery from seven to six. We can wait on the bench.']
      state.solved = true
      return ['Aoi', 'So the ground didn’t disappear. We went up! Look what fell out of the cloud… a tiny star. Case closed!']
    case 'market-rest':
    case 'east':
    case 'garden':
    case 'west': {
      const next = [7, 12, 15, 18, 21, 30].find(h => h > hour())
      state.minutes = Math.floor(state.minutes / 1440) * 1440 + next * 60
      return ['Shiro', `${clock()}. I was keeping watch. With my eyes shut.`]
    }
    case 'cat': return ['Judge', '… Mrrp.']
    case 'hoshi': return ['Mrs. Hoshi', 'Stars get homesick too, you know. Especially the ones that land in little towns.']
    case 'tokita': return ['Mr. Tokita', 'Missing ground? Hmph. I keep the time. Nobody asked me to keep the ground.']
  }
}
