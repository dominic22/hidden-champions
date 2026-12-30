import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activeSites, bridgeHeight, changeRoom, clock, distance, investigate, location, route, sites, state, visible, walkable } from './world.mjs'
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
