export const witnesses = ['Yumi', 'Aoi', 'Tokita', 'Hoshi']
export const statements = [
  'Hoshi carried the satchel before Yumi.',
  'Yumi passed it straight to Tokita.',
  'Aoi was neither first nor last.',
]

// Each failed deduction points back to a specific witness statement.
export function contradiction(order) {
  const at = name => order.indexOf(name)
  if (at('Hoshi') > at('Yumi')) return statements[0]
  if (at('Tokita') !== at('Yumi') + 1) return statements[1]
  if (at('Aoi') === 0 || at('Aoi') === 3) return statements[2]
}

export const capacities = [5, 3]

export function measure(levels, jug, action) {
  const next = [...levels]
  const other = 1 - jug
  if (action === 'fill') next[jug] = capacities[jug]
  if (action === 'empty') next[jug] = 0
  if (action === 'pour') {
    const amount = Math.min(next[jug], capacities[other] - next[other])
    next[jug] -= amount
    next[other] += amount
  }
  return next
}

export const mirrors = [[1, 3], [1, 0], [3, 0], [3, 2], [2, 2], [2, 4], [4, 4], [4, 1]]

// Follow the ray from the lens through the five-by-five mirror box.
export function traceBeam(slants) {
  let x = -1, y = 3, dx = 1, dy = 0
  const points = [[x, y]]
  while (true) {
    x += dx
    y += dy
    if (x < 0 || y < 0 || x >= 5 || y >= 5) {
      points.push([x, y])
      return { points, hit: x === 5 && y === 1 }
    }
    const index = mirrors.findIndex(([mx, my]) => mx === x && my === y)
    if (index < 0) continue
    points.push([x, y])
    const sign = slants[index] === '/' ? -1 : 1
    ;[dx, dy] = [dy * sign, dx * sign]
  }
}

function gridDistance(a, b) {
  return Math.abs(a % 3 - b % 3) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3))
}

export function toggleLanterns(lights, index) {
  return lights.map((lit, i) => gridDistance(i, index) <= 1 ? !lit : lit)
}

export function slideTile(tiles, index) {
  const gap = tiles.indexOf(8)
  if (gridDistance(index, gap) !== 1) return tiles
  const next = [...tiles]
  next[gap] = tiles[index]
  next[index] = 8
  return next
}

export const puzzles = {
  board: {
    title: 'The Travelling Satchel',
    location: 'notice board',
    hint: 'Treat Yumi and Tokita as one pair. Can that pair go first? What if it goes in the middle?',
    reward: 'Tokita had it last! He opens the satchel. Inside is a star with a tiny stamp: “Return to sky.”',
    order: [],
    get solved() { return this.order.length === witnesses.length && !contradiction(this.order) },
  },
  fountain: {
    title: 'The Fountain’s Secret',
    location: 'fountain',
    hint: 'If the small jug already holds 2 L, it can take just 1 L from a full large jug. How can you save 2 L?',
    reward: 'Four litres exactly! A little stone door slides open. Inside: a dripping star and one very damp paw print.',
    levels: [0, 0],
    get solved() { return this.levels[0] === 4 },
  },
  treehouse: {
    title: 'The Borrowed Sun',
    location: 'detective agency',
    hint: 'Start at the lens. Send the light up, then right along the top. It needs to visit the bottom row before it can reach the star.',
    reward: 'The beam slips through a pinhole in the star. A tiny map appears on Shiro’s ceiling, drawn entirely in sunlight.',
    slants: ['\\', '\\', '/', '/', '\\', '/', '\\', '/'],
    get solved() { return traceBeam(this.slants).hit },
  },
  shrine: {
    title: 'Nine Little Wishes',
    location: 'star shrine',
    hint: 'From the start, tap the top left, then the lantern to its right. Two taps remain. Which lanterns can change the dark corners?',
    reward: 'A wish flutters down: “Let the town see the stars up close.” The ink is still wet. So is Judge’s paw.',
    lights: [false, true, false, true, false, true, true, false, false],
    get solved() { return this.lights.every(Boolean) },
  },
  school: {
    title: 'The Torn Postcard',
    location: 'school',
    hint: 'From the start, slide 4 up, 5 right and 7 down. Now bring 2 and 3 into the top row.',
    reward: 'The school is back in one piece. On the back, a postmark reads “Soramachi, altitude 900 m.”',
    tiles: [0, 5, 1, 6, 8, 2, 4, 3, 7],
    get solved() { return this.tiles.every((tile, index) => tile === index) },
  },
}
