import { available, bakery, bakeryOpen, bridgeHeight, clock, distance, investigate, route, sites, state, visible, walkable } from './world.mjs'
import { camera, draw, hit, prepare, project, unproject } from './paint.mjs'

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
  $('#where').textContent = player.y < -320 ? 'Shrine Hill' : player.x > 1660 ? 'School' :
    player.x > 1320 ? 'Great Bridge' : player.x > 580 ? 'Fountain Plaza' :
      player.x < -205 ? 'Shopping Street' : 'Sky Edge'
  $('#pin').style.left = `${6 + (player.x + 1770) / 3900 * 89}%`
  $('#pin').style.top = `${9 + (player.y + 725) / 955 * 77}%`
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
  stop()
  setZoom(0)
  const [name, line] = investigate(site.id)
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
  if (book.open || !dialogue.hidden) return
  camera.level = Math.max(0, Math.min(2, level))
  $('#plus').style.display = camera.level === 2 ? '' : 'none'
}
$('#zoom').onclick = () => setZoom((camera.level + 1) % 3)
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
  destination = sites.findLast(s => visible(s.prop) && hit(s.prop, point))
  if (!destination && hit(bakery, point)) destination = sites.find(s => s.id === 'bakery')
  point.y += bridgeHeight(point.x, point.y)
  path = route(player, destination ?? point)
  if (camera.level === 2) setZoom(1)
}
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const k = e.key.toLowerCase()
  if (k === 'n' && !e.repeat) return notebook()
  if (book.open) return
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault()
  if (e.repeat) return
  if (k === 'e' || k === ' ' || (k === 'escape' && !dialogue.hidden)) return interact(nearby)
  if (k === 'z') setZoom((camera.level + 1) % 3)
  if (k === '-' || k === '_') setZoom(camera.level + 1)
  if (k === '+' || k === '=') setZoom(camera.level - 1)
  if (k === 'escape') setZoom(0)
  if (dialogue.hidden) keys.add(k)
})
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()))
window.addEventListener('blur', stop)

function move(dt) {
  const held = (a, b) => Number(keys.has(a) || keys.has(b))
  let dx = held('d', 'arrowright') - held('a', 'arrowleft')
  let dy = held('s', 'arrowdown') - held('w', 'arrowup')
  const speed = keys.has('shift') ? 450 : 272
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
    player.stride += Math.hypot(dx, dy * 1.45) / 23
    player.face = dx < 0 ? -1 : 1
    player.art = dx ? (keys.has('shift') ? 'shiro-run' : 'shiro-side') : dy < 0 ? 'shiro-back' : 'shiro-front'
  } else {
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
  if (!book.open) {
    time += dt
    if (dialogue.hidden) {
      state.minutes += dt / 3
      move(dt)
    }
    draw(time, dt, path.at(-1))
    nearby = sites.filter(s => available(s) && (distance(s, player) < 102 || distance(s.prop, player) < 110))
      .sort((a, b) => distance(a.prop, player) - distance(b.prop, player))[0]
    prompt.hidden = !nearby || camera.level !== 0 || !dialogue.hidden || path.length > 0
    if (!prompt.hidden) {
      const pos = project(nearby.prop.x, nearby.prop.y - (nearby.verb === 'Rest' ? 110 : 182))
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
