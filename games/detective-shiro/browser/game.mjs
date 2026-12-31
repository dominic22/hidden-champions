import { activeSites, advanceBurn, advanceWalkers, aimGlass, available, bakeryOpen, changeRoom, clock, cloudwatch, distance, eastEdge, focusGlass, glassObjects, investigate, location, route, sites, state, stepAlongPath, walkable } from './world.mjs'
import { camera, draw, elevation, hit, onGround, prepare, project, switchScene, unproject } from './paint.mjs'
import { puzzles } from './puzzles.mjs'
import { openPuzzle, puzzleDialog } from './puzzle-ui.mjs'

const $ = selector => document.querySelector(selector)
const book = $('#notebook')
const dialogue = $('#dialogue')
const prompt = $('#prompt')
const keys = new Set()
const { player } = state
let ready = false
let path = []
let destination
let nearby
let climbing
let time = 0
let last = 0

function stop() {
  keys.clear()
  path = []
  destination = null
  player.moving = false
}

function walkTo(site, point) {
  destination = site
  let goal = site ?? point
  if (site?.prop.patrol) {
    // Stand alongside the speaker, even when approaching from behind.
    const offset = player.x < site.x ? -80 : 80
    const x = walkable(site.x + offset, site.y) ? site.x + offset : site.x - offset
    goal = { x, y: site.y }
  }
  path = route(player, goal)
  if (camera.level === 2) setZoom(1)
}

function travel(door, level = 0) {
  stop()
  player.jump = 0
  nearby = null
  prompt.hidden = true
  setZoom(0)
  changeRoom(door, level)
  $('#zoom').hidden = !!door
  $('#outside').hidden = !door
  switchScene()
}

function takeStairs(site) {
  if (distance(player, site) > 14) return walkTo(site)
  const up = site.id === 'upstairs'
  stop()
  if (!up) travel(cloudwatch, state.inside.level - 1)
  climbing = { up, elapsed: 0 }
  $('nav').hidden = prompt.hidden = true
  moveOnStairs(0)
}

function moveOnStairs(dt) {
  climbing.elapsed += dt
  const t = Math.min(1, climbing.elapsed / 1.15)
  const rise = climbing.up ? t : 1 - t
  player.x = -320
  player.y = -rise * 270
  player.moving = true
  player.face = 1
  player.row = climbing.up ? 2 : 1
  player.stride = (t * 5) % 1
  if (t < 1) return
  if (climbing.up) travel(cloudwatch, state.inside.level + 1)
  else Object.assign(player, { moving: false, aimX: 0, aimY: 1, art: 'shiro-idle' })
  climbing = null
  $('nav').hidden = false
}

function fromNotebook(site, point) {
  book.close()
  const item = site?.room?.sites.find(s => s.id === 'inspect')
  if (item && state.inside?.id === site.id) return walkTo(item)
  if (state.inside) travel(null)
  walkTo(item ? { ...site, followUp: item } : site, point)
}

function puzzleFor(site) {
  if (site.verb === 'Solve') return site.id
  // Once the room's case is solved, the original inspection dialogue returns.
  if (site.id === 'inspect') {
    const id = state.inside.id
    if (puzzles[id] && !puzzles[id].solved) return id
  }
}

function notebook() {
  if (book.open) return book.close()
  if (!ready || !dialogue.hidden) return
  stop()
  prompt.hidden = true
  $('#date').textContent = clock()
  $('#case').textContent = `${state.solved ? '☑' : '☐'} The Missing Ground`
  $('#notes').replaceChildren()
  for (const clue of state.clues.values()) {
    const line = document.createElement('p')
    const stamp = document.createElement('small')
    stamp.textContent = clue.time
    line.append(clue.text, stamp)
    $('#notes').append(line)
  }
  $('#hint').textContent = state.solved ? '★ One warm star. Where did it come from?' :
    !state.clues.has('edge') ? 'What’s below the railing by the stone lantern?' :
    !state.clues.has('bakery') ? 'Ask Ms. Yumi at the bakery. Open 7 to 6.' : 'Better tell Aoi!'
  $('#case-list').replaceChildren()
  for (const [id, puzzle] of Object.entries(puzzles)) {
    const title = document.createElement('h3')
    title.textContent = `${puzzle.solved ? '☑' : '☐'} ${puzzle.title}`
    const entry = document.createElement(puzzle.solved ? 'p' : 'button')
    if (puzzle.solved) entry.textContent = `★ ${puzzle.reward}`
    else {
      entry.textContent = `Walk to the ${puzzle.location} →`
      entry.onclick = () => fromNotebook(sites.find(site => site.id === id))
    }
    $('#case-list').append(title, entry)
  }
  $('#where').textContent = location()
  const position = state.inside ?? player
  $('#pin').style.left = `${6 + (position.x + 2590) / (eastEdge + 2590) * 89}%`
  $('#pin').style.top = `${9 + (position.y + 1110) / 1340 * 77}%`
  book.showModal()
  book.scrollTop = 0
}

function useGlass() {
  stop()
  setZoom(0)
  player.jump = 0
  prompt.hidden = true
  $('nav').hidden = true
  if (!focusGlass()) {
    showDialogue(investigate('glass'))
    player.art = 'shiro-think'
  }
}

function showDialogue([name, line]) {
  $('#dialogue strong').textContent = name
  $('#dialogue span').textContent = line
  dialogue.hidden = false
  $('nav').hidden = true
  prompt.hidden = true
}

function interact(site) {
  if (book.open) return
  if (!dialogue.hidden) {
    dialogue.hidden = true
    $('nav').hidden = false
    player.art = 'shiro-idle'
    player.face = 1
    return
  }
  if (!site || !available(site)) return
  if (site.id === 'leaves') {
    if (distance(player, site) > 18) return walkTo(site)
    aimGlass(site.prop.x - player.x, site.prop.y - player.y)
    return useGlass()
  }
  player.jump = 0
  if (site.id === 'upstairs' || site.id === 'downstairs') return takeStairs(site)
  if (site.id === 'exit') return travel(null)
  if (site.room && (site.id !== 'bakery' || bakeryOpen())) {
    travel(site)
    if (site.followUp) walkTo(site.followUp)
    return
  }
  stop()
  setZoom(0)
  const puzzle = puzzleFor(site)
  if (puzzle) {
    prompt.hidden = true
    return openPuzzle(puzzle)
  }
  showDialogue(site.line ? [site.id === 'gardener' ? 'Shopkeeper' : 'Shiro', site.line] : investigate(site.id))
  player.art = site.verb === 'Look' ? 'shiro-inspect' : 'shiro-think'
  player.face = site.prop.x < player.x ? -1 : 1
  if (player.art === 'shiro-inspect') player.face *= -1
}

function setZoom(level) {
  if (state.inside || state.burn || book.open || !dialogue.hidden) return
  camera.level = Math.max(0, Math.min(2, level))
  $('#plus').style.display = camera.level === 2 ? '' : 'none'
}
$('#zoom').onclick = () => setZoom((camera.level + 1) % 3)
$('#outside').onclick = () => travel(null)
$('#old-town').onclick = () => fromNotebook(null, { x: -1480, y: -710 })
$('#cloudwatch').onclick = () => fromNotebook(null, cloudwatch)
$('#open').onclick = $('#close').onclick = notebook
book.onclick = e => { if (e.target === book) book.close() }
dialogue.onclick = () => interact()
prompt.onclick = () => interact(nearby)
$('#town').onwheel = e => {
  if (e.ctrlKey) return
  e.preventDefault()
  if (Math.abs(e.deltaY) > 2) setZoom(camera.level + Math.sign(e.deltaY))
}
$('#town').oncontextmenu = e => {
  e.preventDefault()
  if (!ready || climbing || state.burn || book.open || puzzleDialog.open || !dialogue.hidden) return
  const point = unproject(e.clientX, e.clientY)
  // A sprite can extend well above its footprint. Aim at its base when clicked.
  const object = glassObjects().filter(p => hit(p, point)).sort((a, b) => b.y - a.y)[0]
  const target = object ?? onGround(point)
  aimGlass(target.x - player.x, target.y - player.y)
  useGlass()
}
$('#town').onpointerdown = e => {
  if (!ready || climbing || !e.isPrimary || e.button !== 0 || book.open || state.burn) return
  if (!dialogue.hidden) return interact()
  const point = unproject(e.clientX, e.clientY)
  // The nearest foreground hit wins, so a shopkeeper standing at a door is still clickable.
  const site = activeSites().filter(s => available(s) && hit(s.prop, point))
    .sort((a, b) => b.prop.y - a.prop.y)[0]
  walkTo(site, onGround(point))
}
window.addEventListener('keydown', e => {
  if (puzzleDialog.open) {
    if (e.key === 'Escape') puzzleDialog.close()
    return
  }
  if (climbing || state.burn || e.ctrlKey || e.metaKey || e.altKey) return
  const k = e.key.toLowerCase()
  if (k === 'n' && !e.repeat) return notebook()
  if (book.open) return
  const space = e.code === 'Space' || k === ' '
  if (space || k.startsWith('arrow')) e.preventDefault()
  if (e.repeat) return
  if (k === 'f' && ready && dialogue.hidden) return useGlass()
  if (space) {
    if (!dialogue.hidden) return interact()
    if (ready && !player.jump) player.jump = 1
    return
  }
  if (k === 'e' || (k === 'escape' && !dialogue.hidden)) return interact(nearby)
  if (k === 'escape' && state.inside) return travel(null)
  if (k === 'z') setZoom((camera.level + 1) % 3)
  if (k === '-' || k === '_') setZoom(camera.level + 1)
  if (k === '+' || k === '=') setZoom(camera.level - 1)
  if (k === 'escape') setZoom(0)
  if (dialogue.hidden) {
    keys.add(k)
    const { dx, dy } = direction()
    aimGlass(dx, dy * .69)
  }
})
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()))
window.addEventListener('blur', stop)

function direction() {
  const held = (a, b) => Number(keys.has(a) || keys.has(b))
  return {
    dx: held('d', 'arrowright') - held('a', 'arrowleft'),
    dy: held('s', 'arrowdown') - held('w', 'arrowup'),
  }
}

function move(dt) {
  player.jump = Math.max(0, player.jump - dt / .54)
  let { dx, dy } = direction()
  const running = keys.has('shift')
  const speed = running ? 450 : 272
  if (dx || dy) {
    destination = null
    path = []
    const length = Math.hypot(dx, dy)
    dx *= speed * dt / length
    dy *= speed * dt * .69 / length
    aimGlass(dx, dy)
    if (!walkable(player.x + dx, player.y)) dx = 0
    if (!walkable(player.x + dx, player.y + dy)) dy = 0
  } else if (path.length) {
    const next = stepAlongPath(player, path, speed * dt)
    dx = next.x - player.x
    dy = next.y - player.y
    aimGlass(dx, dy)
  }
  player.x += dx
  player.y += dy
  player.moving = !!(dx || dy)
  if (player.moving) {
    // Track distance rather than time: blocked movement cannot play a step in place.
    if (!player.jump) player.stride = (player.stride + Math.hypot(dx, dy * 1.45) / (running ? 162 : 118)) % 1
    player.face = dx < 0 ? -1 : 1
    player.row = dx ? (running ? 3 : 0) : dy < 0 ? 2 : 1
  } else if (!player.jump) {
    player.art = 'shiro-idle'
    player.face = player.aimX < 0 ? -1 : 1
  }
  if (destination && !path.length) {
    const arrived = destination
    destination = null
    if (distance(player, arrived) < 95) interact(arrived)
  }
}

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000)
  last = now
  if (!book.open && !puzzleDialog.open) {
    time += dt
    if (climbing) moveOnStairs(dt)
    else if (state.burn) {
      advanceBurn(dt)
      if (!state.burn) $('nav').hidden = false
    } else if (dialogue.hidden) {
      state.minutes += dt / 3
      advanceWalkers(dt, destination)
      move(dt)
    }
    draw(time, dt, path.at(-1))
    nearby = activeSites().filter(s => available(s) && (distance(s, player) < 102 || distance(s.prop, player) < 110))
      .sort((a, b) => distance(a, player) - distance(b, player))[0]
    prompt.hidden = !!climbing || !!state.burn || !nearby || camera.level !== 0 || !dialogue.hidden || puzzleDialog.open || path.length > 0
    if (!prompt.hidden) {
      const lift = nearby.id === 'leaves' || nearby.prop.art === 'exit' ? 64 : nearby.verb === 'Rest' ? 110 : 182
      const pos = project(nearby.room ? nearby.x : nearby.prop.x, nearby.prop.y - elevation(nearby.prop.x, nearby.prop.y) - lift)
      prompt.style.left = `${Math.max(55, Math.min(innerWidth - 55, pos.x))}px`
      prompt.style.top = `${Math.max(64, pos.y + Math.sin(time * 3) * 3)}px`
      const verb = puzzleFor(nearby) ? 'Solve' : nearby.id === 'bakery' && !bakeryOpen() ? 'Read' : nearby.verb
      if ($('#prompt span').textContent !== verb) $('#prompt span').textContent = verb
    }
  }
  requestAnimationFrame(frame)
}

try {
  await prepare()
  ready = true
  $('#loading').hidden = true
  $('nav').hidden = false
  setZoom(0)
  requestAnimationFrame(frame)
} catch (error) {
  $('#loading').textContent = 'Couldn’t load Soramachi. Please reload the page.'
  console.error(error)
}
