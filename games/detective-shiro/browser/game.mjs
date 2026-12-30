import { activeSites, available, bakeryOpen, bridgeHeight, changeRoom, clock, distance, investigate, location, route, sites, state, walkable } from './world.mjs'
import { camera, draw, hit, prepare, project, switchScene, unproject } from './paint.mjs'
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
  path = route(player, site ?? point)
  if (camera.level === 2) setZoom(1)
}

function travel(door) {
  stop()
  player.jump = 0
  nearby = null
  prompt.hidden = true
  setZoom(0)
  changeRoom(door)
  $('#zoom').hidden = !!door
  $('#outside').hidden = !door
  switchScene()
}

function fromNotebook(site, point) {
  book.close()
  if (state.inside) travel(null)
  walkTo(site, point)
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
  $('#pin').style.left = `${6 + (position.x + 2590) / 4720 * 89}%`
  $('#pin').style.top = `${9 + (position.y + 1110) / 1340 * 77}%`
  book.showModal()
  book.scrollTop = 0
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
  player.jump = 0
  if (site.id === 'exit') return travel(null)
  if (site.room && (site.id !== 'bakery' || bakeryOpen())) return travel(site)
  stop()
  setZoom(0)
  if (puzzles[site.id]) {
    prompt.hidden = true
    return openPuzzle(site.id)
  }
  const [name, line] = site.line ? [site.id === 'gardener' ? 'Shopkeeper' : 'Shiro', site.line] : investigate(site.id)
  $('#dialogue strong').textContent = name
  $('#dialogue span').textContent = line
  dialogue.hidden = false
  $('nav').hidden = true
  prompt.hidden = true
  player.art = site.verb === 'Look' ? 'shiro-inspect' : 'shiro-think'
  player.face = site.prop.x < player.x ? -1 : 1
  if (player.art === 'shiro-inspect') player.face *= -1
}

function setZoom(level) {
  if (state.inside || book.open || !dialogue.hidden) return
  camera.level = Math.max(0, Math.min(2, level))
  $('#plus').style.display = camera.level === 2 ? '' : 'none'
}
$('#zoom').onclick = () => setZoom((camera.level + 1) % 3)
$('#outside').onclick = () => travel(null)
$('#old-town').onclick = () => fromNotebook(null, { x: -1480, y: -710 })
$('#open').onclick = $('#close').onclick = notebook
book.onclick = e => { if (e.target === book) book.close() }
dialogue.onclick = () => interact()
prompt.onclick = () => interact(nearby)
$('#town').onwheel = e => {
  if (e.ctrlKey) return
  e.preventDefault()
  if (Math.abs(e.deltaY) > 2) setZoom(camera.level + Math.sign(e.deltaY))
}
$('#town').onpointerdown = e => {
  if (!ready || !e.isPrimary || e.button !== 0 || book.open) return
  if (!dialogue.hidden) return interact()
  const point = unproject(e.clientX, e.clientY)
  // The nearest foreground hit wins, so a shopkeeper standing at a door is still clickable.
  const site = activeSites().filter(s => available(s) && hit(s.prop, point))
    .sort((a, b) => b.prop.y - a.prop.y)[0]
  point.y += bridgeHeight(point.x, point.y)
  walkTo(site, point)
}
window.addEventListener('keydown', e => {
  if (puzzleDialog.open) {
    if (e.key === 'Escape') puzzleDialog.close()
    return
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const k = e.key.toLowerCase()
  if (k === 'n' && !e.repeat) return notebook()
  if (book.open) return
  const space = e.code === 'Space' || k === ' '
  if (space || k.startsWith('arrow')) e.preventDefault()
  if (e.repeat) return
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
  if (dialogue.hidden) keys.add(k)
})
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()))
window.addEventListener('blur', stop)

function move(dt) {
  player.jump = Math.max(0, player.jump - dt / .54)
  const held = (a, b) => Number(keys.has(a) || keys.has(b))
  let dx = held('d', 'arrowright') - held('a', 'arrowleft')
  let dy = held('s', 'arrowdown') - held('w', 'arrowup')
  const running = keys.has('shift')
  const speed = running ? 450 : 272
  if (dx || dy) {
    destination = null
    path = []
    const length = Math.hypot(dx, dy)
    dx *= speed * dt / length
    dy *= speed * dt * .69 / length
    if (!walkable(player.x + dx, player.y)) dx = 0
    if (!walkable(player.x + dx, player.y + dy)) dy = 0
  } else if (path.length) {
    const next = path[0]
    const fraction = Math.min(1, speed * dt / (distance(player, next) || 1))
    dx = (next.x - player.x) * fraction
    dy = (next.y - player.y) * fraction
    if (fraction === 1) path.shift()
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
    player.face = 1
  }
  if (destination && !path.length) {
    if (distance(player, destination) < 95) interact(destination)
    destination = null
  }
}

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000)
  last = now
  if (!book.open && !puzzleDialog.open) {
    time += dt
    if (dialogue.hidden) {
      state.minutes += dt / 3
      move(dt)
    }
    draw(time, dt, path.at(-1))
    nearby = activeSites().filter(s => available(s) && (distance(s, player) < 102 || distance(s.prop, player) < 110))
      .sort((a, b) => distance(a, player) - distance(b, player))[0]
    prompt.hidden = !nearby || camera.level !== 0 || !dialogue.hidden || puzzleDialog.open || path.length > 0
    if (!prompt.hidden) {
      const lift = nearby.id === 'exit' ? 64 : nearby.verb === 'Rest' ? 110 : 182
      const pos = project(nearby.room ? nearby.x : nearby.prop.x, nearby.prop.y - lift)
      prompt.style.left = `${Math.max(55, Math.min(innerWidth - 55, pos.x))}px`
      prompt.style.top = `${Math.max(64, pos.y + Math.sin(time * 3) * 3)}px`
      const verb = nearby.id === 'bakery' && !bakeryOpen() ? 'Read' : nearby.verb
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
