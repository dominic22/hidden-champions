import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activeSites, advanceBurn, advanceWalkers, aimGlass, available, bridgeHeight, changeRoom, charred, clock, distance, focusGlass, glassTarget, investigate, location, route, sites, state, visible, walkable } from './world.mjs'
import { contradiction, measure, puzzles, witnesses } from './puzzles.mjs'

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

test('all buildings have reachable interiors and return to the same entrance', () => {
  const doors = sites.filter(s => s.room)
  assert.equal(doors.length, 9)
  const start = { ...state.player }
  const time = state.minutes
  for (const door of doors) {
    assert.ok(walkable(door.x, door.y), door.id)
    changeRoom(door)
    assert.equal(location(), door.room.title)
    assert.ok(walkable(state.player.x, state.player.y))
    assert.equal(walkable(200, -20), false)
    assert.equal(walkable(-460, 0), false)
    assert.deepEqual(activeSites().map(s => s.id), ['inspect', 'exit'])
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
