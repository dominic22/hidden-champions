import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bridgeHeight, clock, distance, investigate, route, sites, state, visible, walkable } from './world.mjs'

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
  investigate('bakery')
  assert.deepEqual([...state.clues.values()].map(c => c.time), ['Mon 06:58', 'Mon 07:00'])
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
