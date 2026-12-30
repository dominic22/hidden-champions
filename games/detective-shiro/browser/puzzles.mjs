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
}
