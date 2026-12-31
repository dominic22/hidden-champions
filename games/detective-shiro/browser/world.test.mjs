import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activeSites, advanceBurn, advanceWalkers, aimGlass, available, bridgeHeight, changeRoom, charred, clock, cloudwatch, distance, eastEdge, focusGlass, glassTarget, investigate, location, route, sites, state, stepAlongPath, visible, walkable } from './world.mjs'
import { contradiction, measure, mirrors, puzzles, slideTile, toggleLanterns, traceBeam, witnesses } from './puzzles.mjs'
import { depth, flights, groundY, rise, terrace, vertical } from './terrain.mjs'

test('each staircase joins the street and upper terrace without a height jump', () => {
  for (const [left, top, right, bottom] of flights) {
    const x = (left + right) / 2
    assert.equal(rise(x, top - 1), terrace)
    assert.equal(rise(x, top), terrace)
    assert.equal(rise(x, (top + bottom) / 2), terrace / 2)
    assert.equal(rise(x, bottom), 0)
    assert.equal(rise(x, bottom + 1), 0)
  }
})

test('clicks on projected paths map back to the walk grid, including both bridges and all steps', () => {
  const pitch = Math.asin(1 / depth)
  const points = [[0, 28], [-2290, -928], [0, -650], [1320, -620], [1490, 0], [1580, 30]]
  for (const [left, top, right, bottom] of flights) {
    for (let i = 0; i <= 10; i++) points.push([(left + right) / 2, top + (bottom - top) * i / 10])
  }
  for (const [x, y] of points) {
    const screenY = y * depth * Math.sin(pitch) - rise(x, y) * vertical * Math.cos(pitch)
    assert.ok(Math.abs(groundY(x, screenY) - y) < 1e-6, `missed ${x}, ${y}`)
  }
})

test('only one of the 24 satchel routes fits every statement', () => {
  function permutations(names) {
    if (!names.length) return [[]]
    return names.flatMap(name => permutations(names.filter(n => n !== name)).map(rest => [name, ...rest]))
  }
  const answers = permutations(witnesses).filter(order => !contradiction(order))
  assert.deepEqual(answers, [['Hoshi', 'Aoi', 'Yumi', 'Tokita']])
  assert.equal(puzzles.board.solved, false)
  puzzles.board.order = ['Hoshi', 'Yumi', 'Aoi', 'Tokita']
  assert.equal(puzzles.board.solved, false)
  puzzles.board.order = answers[0]
  assert.equal(puzzles.board.solved, true)
  assert.equal(puzzles.fountain.solved, false)
  puzzles.board.order = []
})

test('water transfers stop at capacity or empty, and only four litres wins', () => {
  const { fountain } = puzzles
  for (const [jug, action, expected] of [
    [0, 'fill', [5, 0]], [0, 'pour', [2, 3]], [0, 'pour', [2, 3]],
    [1, 'empty', [2, 0]], [0, 'pour', [0, 2]], [0, 'fill', [5, 2]], [0, 'pour', [4, 3]],
  ]) {
    assert.equal(fountain.solved, false)
    fountain.levels = measure(fountain.levels, jug, action)
    assert.deepEqual(fountain.levels, expected)
  }
  assert.equal(fountain.solved, true)
  assert.deepEqual(measure([3, 3], 1, 'pour'), [5, 1])
  fountain.levels = [0, 0]
})

test('only one mirror layout sends the beam through the box to the star', () => {
  assert.equal(puzzles.treehouse.solved, false)
  const solutions = []
  for (let mask = 0; mask < 2 ** mirrors.length; mask++) {
    const slants = mirrors.map((_, i) => mask & (1 << i) ? '/' : '\\')
    const beam = traceBeam(slants)
    if (beam.hit) solutions.push(beam.points)
  }
  assert.deepEqual(solutions, [[[-1, 3], ...mirrors, [5, 1]]])
})

test('lanterns toggle only orthogonal neighbours and four taps light the shrine', () => {
  const { shrine } = puzzles
  const start = shrine.lights
  const dark = Array(9).fill(false)
  assert.deepEqual(toggleLanterns(dark, 2), [false, true, true, false, false, true, false, false, false])
  assert.deepEqual(toggleLanterns(toggleLanterns(start, 4), 4), start)
  assert.equal(shrine.solved, false)
  shrine.lights = [0, 1, 3, 7].reduce(toggleLanterns, start)
  assert.equal(shrine.solved, true)
  shrine.lights = start
})

test('postcard pieces must slide into an adjacent gap and can restore the photo', () => {
  const { school } = puzzles
  const start = school.tiles
  assert.equal(school.solved, false)
  assert.equal(slideTile(start, 0), start)
  for (const number of [4, 5, 7, 4, 6, 2, 3, 6, 5, 8]) {
    const next = slideTile(school.tiles, school.tiles.indexOf(number - 1))
    assert.notEqual(next, school.tiles)
    school.tiles = next
  }
  assert.equal(school.solved, true)
  school.tiles = start
})

test('each notebook case points to a reachable outdoor puzzle or indoor object', () => {
  for (const id of Object.keys(puzzles)) {
    const site = sites.find(s => s.id === id)
    assert.ok(site, id)
    if (site.room) assert.ok(site.room.sites.some(s => s.id === 'inspect'), id)
    else assert.equal(site.verb, 'Solve')
  }
})

test('all interactions have a continuous walkable route from the street', () => {
  for (const site of sites) {
    const path = route(state.player, site)
    assert.ok(distance(path.at(-1), site) < 25, site.id)
    for (const [i, step] of path.entries()) {
      assert.ok(walkable(step.x, step.y), site.id)
      if (i) assert.ok(distance(path[i - 1], step) <= 29, site.id)
    }
  }
})

test('Shiro keeps a steady pace across path cells at different frame rates', () => {
  for (const fps of [30, 60, 120]) {
    let player = { x: 0, y: 20 }
    const path = route(player, { x: 400, y: 20 })
    for (let i = 0; i < fps; i++) {
      const next = stepAlongPath(player, path, 272 / fps)
      assert.ok(Math.abs(distance(player, next) - 272 / fps) < 1e-8)
      player = next
    }
    assert.ok(Math.abs(player.x - 272) < 1e-8)
  }
  const corner = [{ x: 20, y: 0 }, { x: 20, y: 20 }]
  const turn = stepAlongPath({ x: 0, y: 0 }, corner, 34.5)
  assert.deepEqual(turn, { x: 20, y: 10 })
  assert.deepEqual(stepAlongPath(turn, corner, 20), { x: 20, y: 20 })
  assert.equal(corner.length, 0)
})

test('walkers loop on open ground, respect schedules and wait for conversation', t => {
  const actors = sites.filter(s => s.prop.patrol)
  const start = state.minutes
  const player = { ...state.player }
  const saved = actors.map(({ prop }) => ({ x: prop.x, y: prop.y, patrol: { ...prop.patrol } }))
  t.after(() => {
    state.minutes = start
    Object.assign(state.player, player)
    actors.forEach(({ prop }, i) => Object.assign(prop, saved[i]))
  })
  const aoi = actors.find(s => s.id === 'aoi')
  const origin = { x: aoi.x, y: aoi.y }
  for (let i = 0; i < 100; i++) advanceWalkers(.05, aoi)
  assert.equal(distance(aoi, origin), 0)
  for (const { id, prop } of actors) {
    if (id === 'cat' || id === 'yumi') assert.equal(prop.patrol.wait, prop.patrol.stops[0][2])
  }
  state.minutes = 12 * 60
  Object.assign(state.player, { x: aoi.x - 80, y: aoi.y })
  for (let i = 0; i < 60; i++) advanceWalkers(.05)
  assert.equal(distance(aoi, origin), 0)
  Object.assign(state.player, player)
  const visited = new Set()
  for (let i = 0; i < 800; i++) {
    advanceWalkers(.05)
    for (const actor of actors) {
      const { id, prop, x, y } = actor
      assert.ok(walkable(x, y), `${id}: ${x}, ${y}`)
      assert.equal(distance(actor, prop), 0)
      if (prop.patrol.moving) visited.add(id)
      if (visited.has(id) && x === prop.patrol.stops[0][0] && y === prop.patrol.stops[0][1]) {
        visited.add(`${id}:returned`)
      }
    }
  }
  for (const id of ['aoi', 'yumi', 'cat', 'hoshi', 'tokita', 'gardener']) {
    assert.ok(visited.has(`${id}:returned`), id)
  }
})

test('the arch lifts Shiro on the bridge, not on the hill behind it', () => {
  assert.equal(walkable(1490, 140), false)
  assert.equal(walkable(1490, 0), true)
  assert.equal(bridgeHeight(1490, 0), 82)
  assert.equal(bridgeHeight(1490, -560), 0)
  assert.equal(walkable(922, -35), false) // fountain
})

test('Old Town connects the west steps and Lantern Bridge without crossing the cliff', () => {
  const square = { x: -1480, y: -710 }
  const up = route(state.player, square)
  assert.ok(up.some(p => p.y === -400 && Math.abs(p.x + 2000) <= 80))
  const across = route(square, sites.find(s => s.id === 'clock-tower'))
  assert.ok(across.some(p => p.x === 0 && p.y < -600))
  assert.ok([...up, ...across].every(p => walkable(p.x, p.y)))
  assert.equal(walkable(-1600, -400), false)
  assert.equal(walkable(0, -450), false)
})

test('the market connects School Hill to the upper terrace without crossing the cliff', () => {
  const street = route(state.player, cloudwatch)
  assert.ok(street.some(p => p.x === 1500 && Math.abs(p.y) <= 40))
  const hill = route(cloudwatch, sites.find(s => s.id === 'stationers'))
  assert.ok(hill.some(p => p.y === -400 && Math.abs(p.x - 2510) <= 70))
  assert.equal(walkable(2200, -400), false)
  assert.equal(walkable(eastEdge, 0), false)
  assert.ok([...street, ...hill].every(p => walkable(p.x, p.y)))
})

test('all buildings have reachable interiors and return to the same entrance', () => {
  const doors = sites.filter(s => s.room)
  assert.equal(doors.length, 13)
  assert.equal(new Set(doors.map(door => door.id)).size, doors.length)
  const start = { ...state.player }
  const time = state.minutes
  for (const door of doors) {
    assert.ok(walkable(door.x, door.y), door.id)
    changeRoom(door)
    assert.equal(location(), door.room.title)
    assert.ok(walkable(state.player.x, state.player.y))
    assert.equal(walkable(200, -20), false)
    assert.equal(walkable(-460, 0), false)
    assert.deepEqual(activeSites().map(s => s.id), door === cloudwatch ? ['inspect', 'exit', 'upstairs'] : ['inspect', 'exit'])
    for (const site of activeSites()) {
      const path = route(state.player, site)
      assert.equal(distance(path.at(-1), site), 0)
      assert.ok(path.every(p => walkable(p.x, p.y)))
    }
    changeRoom(null)
    assert.equal(distance(state.player, door), 0)
    assert.equal(activeSites(), sites)
    assert.equal(state.minutes, time)
  }
  Object.assign(state.player, start)
})

test('Cloudwatch has reachable landings both ways and keeps its street exit', () => {
  const start = { ...state.player }
  for (const level of [0, 1, 2, 3, 4, 3, 2, 1, 0]) {
    changeRoom(cloudwatch, level)
    assert.equal(state.inside.room, cloudwatch.floors[level])
    assert.equal(activeSites().some(s => s.id === 'upstairs'), level < 4)
    assert.equal(activeSites().some(s => s.id === 'downstairs'), level > 0)
    assert.equal(activeSites().some(s => s.id === 'exit'), level === 0)
    for (const site of activeSites()) {
      assert.equal(distance(route(state.player, site).at(-1), site), 0)
    }
  }
  changeRoom(null)
  assert.equal(location(), 'East Market')
  assert.equal(distance(state.player, cloudwatch), 0)
  Object.assign(state.player, start)
})

test('the glass needs daylight and each pile burns once per day', () => {
  const [first, second] = sites.filter(s => s.id === 'leaves')
  const start = state.minutes
  const player = { ...state.player }
  aimGlass(-1, 0)
  state.minutes = 18 * 60
  assert.equal(focusGlass(), false)
  state.minutes = 6 * 60
  assert.equal(focusGlass(), true)
  assert.equal(state.burn.target, first.prop)
  assert.equal(state.player.art, 'shiro-inspect')
  advanceBurn(1)
  assert.equal(focusGlass(), false)
  advanceBurn(1.5)
  assert.equal(state.burn, null)
  assert.equal(state.player.art, 'shiro-idle')
  assert.equal(available(first), false)
  assert.notEqual(glassTarget().target, first.prop)
  assert.equal(available(second), true)
  state.minutes += 1440
  assert.equal(available(first), true)
  delete first.prop.burnedOn
  state.minutes = start
  Object.assign(state.player, player)
})

test('the lens fires in place, ignores targets behind Shiro and reacts to materials', () => {
  const player = { ...state.player }
  function fire(x, y, dx, dy, effect) {
    Object.assign(state.player, { x, y })
    aimGlass(dx, dy)
    assert.ok(focusGlass())
    const { target, duration } = state.burn
    assert.equal(state.burn.effect, effect)
    advanceBurn(duration)
    assert.equal(state.player.x, x)
    assert.equal(state.player.y, y)
    return target
  }
  assert.equal(fire(0, 28, 1, 0, 'glint'), null)
  const board = fire(478, 80, 0, -1, 'scorch')
  assert.equal(board.art, 'notice-board')
  assert.ok(board.mark && charred(board))
  delete board.mark
  delete board.burnedOn
  const stone = fire(-102, -30, 0, -1, 'glint')
  assert.equal(stone.art, 'stone-lantern')
  assert.equal(charred(stone), false)
  assert.equal(fire(922, 64, 0, -1, 'steam').art, 'fountain')
  const flowers = fire(371, 40, 0, -1, 'wilt')
  assert.ok(charred(flowers))
  delete flowers.burnedOn
  // Aoi blocks a beam heading towards the bench behind her.
  assert.equal(fire(168, 100, 0, -1, 'glint').art, 'aoi')
  changeRoom(sites.find(s => s.id === 'general-store'))
  const crate = fire(0, -20, 1, 0, 'scorch')
  assert.equal(crate.art, 'crate')
  delete crate.mark
  delete crate.burnedOn
  changeRoom(null)
  Object.assign(state.player, player)
})

test('waiting opens the bakery, clues are timestamped once and Aoi resolves the case', () => {
  assert.equal(clock(), 'Mon 06:58')
  investigate('bakery')
  assert.equal(state.clues.size, 0)
  investigate('edge')
  investigate('aoi')
  assert.equal(state.solved, false)
  investigate('east')
  assert.equal(clock(), 'Mon 07:00')
  investigate('edge')
  investigate('yumi')
  assert.deepEqual([...state.clues.values()].map(c => c.time), ['Mon 06:58', 'Mon 07:00'])
  changeRoom(sites.find(s => s.id === 'bakery'))
  changeRoom(null)
  investigate('aoi')
  assert.equal(state.solved, true)
  investigate('west')
  assert.equal(visible({ art: 'judge' }), true)
  state.minutes += 40
  assert.equal(visible({ art: 'judge' }), false)
  state.minutes = 21 * 60
  investigate('east')
  assert.equal(clock(), 'Tue 06:00')
})
