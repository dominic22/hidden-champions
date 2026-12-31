import { capacities, contradiction, measure, mirrors, puzzles, slideTile, statements, toggleLanterns, traceBeam, witnesses } from './puzzles.mjs'

export const puzzleDialog = document.querySelector('#puzzle')
const $ = selector => puzzleDialog.querySelector(selector)
const feedback = $('#feedback')
const { board, fountain, treehouse, shrine, school } = puzzles
let current
const history = Object.fromEntries(Object.keys(puzzles).map(id => [id, []]))

function play(key, next) {
  const puzzle = puzzles[current]
  if (puzzle.solved || next === puzzle[key]) return
  history[current].push({ [key]: puzzle[key] })
  puzzle[key] = next
  render()
}

for (const text of statements) {
  const line = document.createElement('li')
  line.textContent = text
  $('#statements').append(line)
}

for (const name of witnesses) {
  const card = document.createElement('button')
  card.innerHTML = `<img alt="" src="./art/${name.toLowerCase()}.webp"><span></span>${name}`
  card.onclick = () => play('order', [...board.order, name])
  $('#portraits').append(card)
}

for (const [index, size] of capacities.entries()) {
  const jug = document.createElement('div')
  jug.setAttribute('role', 'group')
  jug.setAttribute('aria-label', `${size} litre jug`)
  jug.innerHTML = `<div class="glass" style="--size:${size}"><strong></strong></div>
    <button data-action="fill">Fill</button>
    <button data-action="pour">Pour into ${capacities[1 - index]} L</button>
    <button data-action="empty">Empty</button>`
  for (const button of jug.querySelectorAll('button')) {
    button.onclick = () => play('levels', measure(fountain.levels, index, button.dataset.action))
  }
  $('#jugs').append(jug)
}

for (const [i, [x, y]] of mirrors.entries()) {
  const mirror = document.createElement('button')
  mirror.style.gridArea = `${y + 1} / ${x + 2}`
  mirror.onclick = () => {
    const next = [...treehouse.slants]
    next[i] = next[i] === '/' ? '\\' : '/'
    play('slants', next)
  }
  $('#mirror-box').append(mirror)
}

for (let i = 0; i < 9; i++) {
  const lantern = document.createElement('button')
  lantern.setAttribute('aria-label', `Lantern ${i + 1}`)
  lantern.innerHTML = '<img src="./art/lantern-festival.webp" alt="">'
  lantern.onclick = () => play('lights', toggleLanterns(shrine.lights, i))
  $('#lanterns').append(lantern)

  const piece = document.createElement('button')
  piece.style.backgroundPosition = `${i % 3 * 50}% ${Math.floor(i / 3) * 50}%`
  piece.innerHTML = `<span>${i + 1}</span>`
  piece.onclick = () => play('tiles', slideTile(school.tiles, school.tiles.indexOf(i)))
  $('#postcard').append(piece)
}

function renderMirrors() {
  const { points, hit } = traceBeam(treehouse.slants)
  $('#beam').setAttribute('points', points.join(' '))
  $('#star').classList.toggle('lit', hit)
  $('#mirror-box').querySelectorAll('button').forEach((button, i) => {
    const [x, y] = mirrors[i]
    const rises = treehouse.slants[i] === '/'
    button.classList.toggle('rising', rises)
    button.setAttribute('aria-label', `Mirror row ${y + 1}, column ${x + 1}, sloping ${rises ? 'up' : 'down'}`)
    button.disabled = hit
  })
  const [x, y] = points.at(-1)
  const edge = x < 0 ? 'left' : x >= 5 ? 'right' : y < 0 ? 'top' : 'bottom'
  const count = points.length - 2
  $('#beam-status').textContent = hit ? '' : `The beam leaves the ${edge} edge after ${count} reflection${count === 1 ? '' : 's'}.`
}

function renderLanterns() {
  for (const [i, button] of [...$('#lanterns').children].entries()) {
    button.setAttribute('aria-pressed', shrine.lights[i])
    button.disabled = shrine.solved
  }
  $('#lit-count').textContent = shrine.solved ? '' : `${shrine.lights.filter(Boolean).length} of 9 lit`
}

function renderPostcard() {
  $('#postcard').classList.toggle('complete', school.solved)
  for (const [i, piece] of [...$('#postcard').children].entries()) {
    const pos = school.tiles.indexOf(i)
    piece.style.transform = `translate(${pos % 3 * 100}%, ${Math.floor(pos / 3) * 100}%)`
    piece.hidden = i === 8 && !school.solved
    piece.disabled = school.solved || slideTile(school.tiles, pos) === school.tiles
  }
}

function render() {
  const puzzle = puzzles[current]
  feedback.textContent = ''
  if (current === 'board') {
    const { order } = board
    for (const [index, card] of [...$('#portraits').children].entries()) {
      const position = order.indexOf(witnesses[index]) + 1
      card.disabled = position > 0
      card.querySelector('span').textContent = position || ''
    }
    $('#order').textContent = order.length ? order.join(' → ') : 'Who had it first?'
    if (order.length === witnesses.length && !board.solved) {
      feedback.textContent = `That doesn’t fit this note: “${contradiction(order)}”`
    }
  } else if (current === 'fountain') {
    for (const [index, jug] of [...$('#jugs').children].entries()) {
      const amount = fountain.levels[index]
      jug.style.setProperty('--level', `${amount / capacities[index] * 100}%`)
      jug.querySelector('strong').textContent = `${amount} / ${capacities[index]} L`
      for (const button of jug.querySelectorAll('button')) {
        const next = measure(fountain.levels, index, button.dataset.action)
        button.disabled = puzzle.solved || next[index] === amount
      }
    }
  } else if (current === 'treehouse') renderMirrors()
  else if (current === 'shrine') renderLanterns()
  else if (current === 'school') renderPostcard()
  $('#undo').disabled = $('#reset').disabled = history[current].length === 0
  $('#actions').hidden = puzzle.solved
  $('#done').hidden = !puzzle.solved
  if (puzzle.solved) feedback.textContent = `★ ${puzzle.reward}`
}

$('#hint-button').onclick = () => { feedback.textContent = puzzles[current].hint }
$('#undo').onclick = () => {
  Object.assign(puzzles[current], history[current].pop())
  render()
}
$('#reset').onclick = () => {
  Object.assign(puzzles[current], history[current][0])
  history[current] = []
  render()
}
$('.exit').onclick = $('#done').onclick = () => puzzleDialog.close()

export function openPuzzle(id) {
  current = id
  $('#puzzle-title').textContent = puzzles[id].title
  for (const key of Object.keys(puzzles)) $(`#${key}`).hidden = key !== id
  $('#done').textContent = id === 'board' || id === 'fountain' ? 'Back to town' : 'Back to room'
  render()
  puzzleDialog.showModal()
  puzzleDialog.scrollTop = 0
}
